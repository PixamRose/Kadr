//! Kadr — partie Rust : préparation des médias (FFmpeg), projets, export vidéo.

use base64::Engine;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::hash_map::DefaultHasher;
use std::fs::{self, File};
use std::hash::{Hash, Hasher};
use std::io::{BufRead, BufReader, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::process::{Child, ChildStdin, Command, Stdio};
use std::sync::Mutex;
use tauri::http::{header, Response, StatusCode};
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Emitter, Manager, State};

/* ---------------------------------------------------------------- outils */

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Trouve ffmpeg / ffprobe : dossier de l'application, puis PATH, puis WinGet.
fn ffbin(app: &AppHandle, name: &str) -> PathBuf {
    let exe = format!("{name}.exe");
    if let Ok(r) = app.path().resource_dir() {
        let p = r.join("bin").join(&exe);
        if p.exists() {
            return p;
        }
    }
    if let Ok(cur) = std::env::current_exe() {
        if let Some(d) = cur.parent() {
            let p = d.join(&exe);
            if p.exists() {
                return p;
            }
        }
    }
    if let Ok(path) = std::env::var("PATH") {
        for dir in std::env::split_paths(&path) {
            let p = dir.join(&exe);
            if p.exists() {
                return p;
            }
        }
    }
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        let pk = Path::new(&local).join("Microsoft").join("WinGet").join("Packages");
        if let Ok(rd) = fs::read_dir(&pk) {
            for e in rd.flatten() {
                if e.file_name().to_string_lossy().contains("FFmpeg") {
                    if let Ok(sub) = fs::read_dir(e.path()) {
                        for s in sub.flatten() {
                            let p = s.path().join("bin").join(&exe);
                            if p.exists() {
                                return p;
                            }
                        }
                    }
                }
            }
        }
    }
    PathBuf::from(name)
}

/// Commande sans fenêtre console sous Windows.
fn cmd(p: &Path) -> Command {
    let mut c = Command::new(p);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        c.creation_flags(0x0800_0000);
    }
    c
}

fn data_dir(app: &AppHandle, sub: &str) -> Result<PathBuf, String> {
    let d = app.path().app_data_dir().map_err(err)?.join(sub);
    fs::create_dir_all(&d).map_err(err)?;
    Ok(d)
}

fn cache_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let d = app.path().app_cache_dir().map_err(err)?.join("media");
    fs::create_dir_all(&d).map_err(err)?;
    Ok(d)
}

fn write_atomic(path: &Path, data: &[u8]) -> Result<(), String> {
    let tmp = path.with_extension("tmp");
    fs::write(&tmp, data).map_err(err)?;
    fs::rename(&tmp, path).map_err(err)
}

/* ------------------------------------------------------------ vérification */

#[tauri::command]
fn check_ffmpeg(app: AppHandle) -> bool {
    cmd(&ffbin(&app, "ffmpeg"))
        .arg("-version")
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .map(|s| s.success())
        .unwrap_or(false)
}

/* ------------------------------------------------------ préparation média */

#[derive(Serialize)]
struct MediaInfo {
    kind: String,
    duration: f64,
    width: u32,
    height: u32,
    fps: f64,
    has_audio: bool,
    src: String,
    peaks: Vec<f32>,
    mode: String,
}

#[derive(Clone, Serialize)]
struct Progress {
    path: String,
    pct: f64,
}

const IMG_EXT: &[&str] = &["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif", "svg", "jfif"];

fn probe(app: &AppHandle, path: &str) -> Result<Value, String> {
    let out = cmd(&ffbin(app, "ffprobe"))
        .args(["-v", "error", "-print_format", "json", "-show_streams", "-show_format", path])
        .output()
        .map_err(|e| format!("FFprobe introuvable : {e}"))?;
    if !out.status.success() {
        return Err(format!("Fichier illisible : {}", String::from_utf8_lossy(&out.stderr)));
    }
    serde_json::from_slice(&out.stdout).map_err(err)
}

fn compute_peaks(app: &AppHandle, path: &str) -> Vec<f32> {
    // 6000 échantillons/s mono → 60 pics par seconde
    let child = cmd(&ffbin(app, "ffmpeg"))
        .args(["-v", "error", "-i", path, "-vn", "-ac", "1", "-ar", "6000", "-f", "s16le", "-"])
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn();
    let Ok(mut child) = child else { return vec![] };
    let mut out = Vec::new();
    let mut buf = vec![0u8; 200]; // 100 échantillons
    let mut stdout = child.stdout.take().unwrap();
    loop {
        let mut got = 0;
        while got < buf.len() {
            match stdout.read(&mut buf[got..]) {
                Ok(0) => break,
                Ok(n) => got += n,
                Err(_) => break,
            }
        }
        if got < 2 {
            break;
        }
        let mut mx = 0i32;
        for ch in buf[..got - got % 2].chunks_exact(2) {
            let v = (i16::from_le_bytes([ch[0], ch[1]]) as i32).abs();
            if v > mx {
                mx = v;
            }
        }
        out.push((mx as f32 / 32768.0).min(1.0));
        if got < buf.len() {
            break;
        }
    }
    let _ = child.wait();
    out
}

/// Encodeur matériel disponible (détecté une seule fois) : NVIDIA, Intel, AMD, sinon logiciel.
fn hw_encoder(app: &AppHandle) -> Option<&'static str> {
    static HW: std::sync::OnceLock<Option<&'static str>> = std::sync::OnceLock::new();
    *HW.get_or_init(|| {
        for enc in ["h264_nvenc", "h264_qsv", "h264_amf"] {
            let ok = cmd(&ffbin(app, "ffmpeg"))
                .args(["-v", "error", "-f", "lavfi", "-i", "color=c=black:s=320x240:d=0.2", "-frames:v", "3", "-c:v", enc, "-f", "null", "-"])
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
                .map(|s| s.success())
                .unwrap_or(false);
            if ok {
                return Some(enc);
            }
        }
        None
    })
}

fn video_encode_args(app: &AppHandle) -> Vec<String> {
    let v: Vec<&str> = match hw_encoder(app) {
        Some("h264_nvenc") => vec!["-c:v", "h264_nvenc", "-preset", "p4", "-rc", "vbr", "-cq", "20", "-b:v", "0", "-g", "15", "-bf", "0"],
        Some("h264_qsv") => vec!["-c:v", "h264_qsv", "-global_quality", "21", "-g", "15", "-bf", "0"],
        Some("h264_amf") => vec!["-c:v", "h264_amf", "-quality", "speed", "-rc", "cqp", "-qp_i", "19", "-qp_p", "21", "-g", "15", "-bf", "0"],
        _ => vec!["-c:v", "libx264", "-preset", "superfast", "-crf", "19", "-g", "15", "-bf", "0"],
    };
    v.into_iter().map(String::from).collect()
}

/// Intervalle maximal entre images clés sur les 12 premières secondes.
fn key_gap(app: &AppHandle, path: &str) -> f64 {
    let out = cmd(&ffbin(app, "ffprobe"))
        .args(["-v", "error", "-select_streams", "v:0", "-skip_frame", "nokey", "-show_entries", "frame=pts_time", "-of", "csv=p=0", "-read_intervals", "%+12", path])
        .output();
    let Ok(out) = out else { return 99.0 };
    let ts: Vec<f64> = String::from_utf8_lossy(&out.stdout).lines().filter_map(|l| l.trim().trim_end_matches(',').parse().ok()).collect();
    if ts.len() < 2 {
        return 99.0;
    }
    ts.windows(2).map(|w| w[1] - w[0]).fold(0.0, f64::max)
}

/// Taille paire qui tient dans maxw x maxh en gardant les proportions.
fn fit_dims(w: u32, h: u32, maxw: u32, maxh: u32) -> (u32, u32) {
    if w == 0 || h == 0 {
        return (1280, 720);
    }
    let k = (maxw as f64 / w as f64).min(maxh as f64 / h as f64).min(1.0);
    let ev = |v: f64| ((v / 2.0).round() as u32 * 2).max(2);
    (ev(w as f64 * k), ev(h as f64 * k))
}

/// Vidéo lisible telle quelle par l'aperçu (H.264 8 bits dans MP4/MOV, son AAC/MP3) : aucune copie.
#[allow(clippy::too_many_arguments)]
fn direct_video_ok(app: &AppHandle, ext: &str, vs: &Value, acodec: &str, has_audio: bool, w: u32, h: u32, path: &str, hevc: bool) -> bool {
    let vcodec = vs["codec_name"].as_str().unwrap_or("");
    let pix = vs["pix_fmt"].as_str().unwrap_or("");
    ["mp4", "m4v", "mov"].contains(&ext)
        && ((vcodec == "h264" && (pix == "yuv420p" || pix == "yuvj420p"))
            // HEVC (iPhone…) lu nativement par WebView2 quand le décodeur matériel est présent
            || (hevc && vcodec == "hevc" && (pix == "yuv420p" || pix == "yuvj420p" || pix == "yuv420p10le")))
        && w <= 3840
        && h <= 3840
        && (!has_audio || ["aac", "mp3"].contains(&acodec))
        && key_gap(app, path) <= 2.1
}

fn run_ffmpeg_progress(app: &AppHandle, mut c: Command, path: &str, duration: f64) -> Result<(), String> {
    c.args(["-progress", "pipe:1", "-nostats"]);
    c.stdout(Stdio::piped()).stderr(Stdio::piped());
    let mut child = c.spawn().map_err(|e| format!("FFmpeg introuvable : {e}"))?;
    let stdout = child.stdout.take().unwrap();
    let mut stderr = child.stderr.take().unwrap();
    let errt = std::thread::spawn(move || {
        let mut s = String::new();
        let _ = stderr.read_to_string(&mut s);
        s
    });
    for line in BufReader::new(stdout).lines().map_while(Result::ok) {
        if let Some(v) = line.strip_prefix("out_time_us=") {
            if let Ok(us) = v.trim().parse::<f64>() {
                if duration > 0.0 {
                    let _ = app.emit("media-progress", Progress { path: path.into(), pct: (us / 1e6 / duration).clamp(0.0, 1.0) });
                }
            }
        }
    }
    let st = child.wait().map_err(err)?;
    let e = errt.join().unwrap_or_default();
    if st.success() {
        Ok(())
    } else {
        Err(e.lines().last().unwrap_or("erreur FFmpeg").to_string())
    }
}

fn prepare(app: &AppHandle, path: &str, hevc: bool) -> Result<MediaInfo, String> {
    let p = Path::new(path);
    if !p.exists() {
        return Err("Fichier introuvable".into());
    }
    let ext = p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    if IMG_EXT.contains(&ext.as_str()) {
        return Ok(MediaInfo { kind: "image".into(), duration: 5.0, width: 0, height: 0, fps: 0.0, has_audio: false, src: path.into(), peaks: vec![], mode: "image".into() });
    }
    let info = probe(app, path)?;
    let streams = info["streams"].as_array().cloned().unwrap_or_default();
    let vstream = streams.iter().find(|s| s["codec_type"] == "video" && s["disposition"]["attached_pic"].as_i64().unwrap_or(0) == 0).cloned();
    let astream = streams.iter().find(|s| s["codec_type"] == "audio").cloned();
    let has_audio = astream.is_some();
    let duration = info["format"]["duration"].as_str().and_then(|d| d.parse::<f64>().ok()).unwrap_or(0.0);
    if vstream.is_none() && !has_audio {
        return Err("Aucune piste vidéo ou audio".into());
    }
    let kind = if vstream.is_some() { "video" } else { "audio" };
    let acodec = astream.as_ref().and_then(|a| a["codec_name"].as_str().map(String::from)).unwrap_or_default();
    let (w, hh) = vstream.as_ref().map(|s| (s["width"].as_u64().unwrap_or(0) as u32, s["height"].as_u64().unwrap_or(0) as u32)).unwrap_or((0, 0));
    let fps = vstream
        .as_ref()
        .and_then(|s| s["avg_frame_rate"].as_str().or(s["r_frame_rate"].as_str()))
        .and_then(|r| {
            let mut it = r.split('/');
            let a: f64 = it.next()?.parse().ok()?;
            let b: f64 = it.next().unwrap_or("1").parse().ok()?;
            if b > 0.0 { Some(a / b) } else { None }
        })
        .unwrap_or(30.0);

    // Clé de cache : chemin + taille + date de modification
    let meta = fs::metadata(p).map_err(err)?;
    let mut h = DefaultHasher::new();
    path.hash(&mut h);
    meta.len().hash(&mut h);
    if let Ok(m) = meta.modified() {
        m.hash(&mut h);
    }
    let key = format!("{:016x}", h.finish());
    let dir = cache_dir(app)?;
    let peaks_file = dir.join(format!("{key}.peaks.json"));

    // Forme d'onde calculée en parallèle de la conversion
    let peaks_thread = if has_audio && !peaks_file.exists() {
        let app2 = app.clone();
        let path2 = path.to_string();
        let pf = peaks_file.clone();
        Some(std::thread::spawn(move || {
            let pk = compute_peaks(&app2, &path2);
            let _ = fs::write(&pf, serde_json::to_string(&pk).unwrap_or_default());
            let _ = app2.emit("media-peaks", serde_json::json!({ "path": path2, "peaks": pk }));
        }))
    } else {
        None
    };

    let mut mode = String::from("cache");
    let src: PathBuf;
    if kind == "audio" {
        // Formats lus directement : aucune conversion
        if ["mp3", "aac", "vorbis", "opus", "flac", "pcm_s16le", "pcm_s24le", "pcm_f32le"].contains(&acodec.as_str())
            && ["mp3", "m4a", "aac", "ogg", "opus", "flac", "wav"].contains(&ext.as_str())
        {
            src = p.to_path_buf();
            mode = "direct".into();
        } else {
            let out = dir.join(format!("{key}.m4a"));
            if !out.exists() {
                let tmp = dir.join(format!("{key}.part.m4a"));
                let mut c = cmd(&ffbin(app, "ffmpeg"));
                c.args(["-y", "-v", "error", "-i", path, "-vn", "-map", "0:a:0", "-c:a", "aac", "-b:a", "256k", "-ac", "2"]).arg(&tmp);
                run_ffmpeg_progress(app, c, path, duration).map_err(|e| format!("Conversion impossible : {e}"))?;
                fs::rename(&tmp, &out).map_err(err)?;
                mode = "converted".into();
            }
            src = out;
        }
    } else if direct_video_ok(app, &ext, vstream.as_ref().unwrap(), &acodec, has_audio, w, hh, path, hevc) {
        src = p.to_path_buf();
        mode = "direct".into();
    } else {
        let out = dir.join(format!("{key}.mp4"));
        if !out.exists() {
            let tmp = dir.join(format!("{key}.part.mp4"));
            let vs = vstream.as_ref().unwrap();
            let vcodec = vs["codec_name"].as_str().unwrap_or("");
            let pix = vs["pix_fmt"].as_str().unwrap_or("");
            let audio_ok = !has_audio || ["aac", "mp3"].contains(&acodec.as_str());
            // Vidéo déjà compatible et facile à parcourir : simple copie, quasi instantanée
            let copy_ok = vcodec == "h264" && (pix == "yuv420p" || pix == "yuvj420p") && w <= 3840 && hh <= 3840 && key_gap(app, path) <= 2.1;
            let nv = hw_encoder(app) == Some("h264_nvenc");
            let mut c = cmd(&ffbin(app, "ffmpeg"));
            if copy_ok {
                c.args(["-y", "-v", "error", "-i", path, "-map", "0:v:0", "-map", "0:a:0?", "-c:v", "copy"]);
                if audio_ok {
                    c.args(["-c:a", "copy"]);
                } else {
                    c.args(["-c:a", "aac", "-b:a", "192k", "-ac", "2"]);
                }
                c.args(["-movflags", "+faststart"]).arg(&tmp);
                mode = "copy".into();
            } else if nv {
                let (tw, th) = fit_dims(w, hh, 2560, 1440);
                c.args(["-y", "-v", "error", "-hwaccel", "cuda", "-hwaccel_output_format", "cuda", "-i", path, "-map", "0:v:0", "-map", "0:a:0?"]);
                c.args(["-vf", &format!("scale_cuda={tw}:{th}:format=yuv420p")]);
                c.args(["-c:v", "h264_nvenc", "-preset", "p1", "-rc", "vbr", "-cq", "20", "-b:v", "0", "-g", "15", "-bf", "0"]);
                c.args(["-c:a", "aac", "-b:a", "192k", "-ac", "2", "-movflags", "+faststart"]).arg(&tmp);
                mode = "nvenc-gpu".into();
            } else {
                c.args(["-y", "-v", "error", "-hwaccel", "auto", "-i", path, "-map", "0:v:0", "-map", "0:a:0?",
                    "-vf", "scale=w='min(2560,iw)':h='min(1440,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p"]);
                c.args(video_encode_args(app));
                c.args(["-c:a", "aac", "-b:a", "192k", "-ac", "2", "-movflags", "+faststart"]).arg(&tmp);
                mode = hw_encoder(app).unwrap_or("libx264").into();
            }
            let r = run_ffmpeg_progress(app, c, path, duration);
            if let Err(e) = r {
                let _ = fs::remove_file(&tmp);
                // Repli : encodage logiciel
                let mut c = cmd(&ffbin(app, "ffmpeg"));
                c.args(["-y", "-v", "error", "-i", path, "-map", "0:v:0", "-map", "0:a:0?",
                    "-vf", "scale=w='min(2560,iw)':h='min(1440,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,format=yuv420p",
                    "-c:v", "libx264", "-preset", "superfast", "-crf", "19", "-g", "15", "-bf", "0",
                    "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-movflags", "+faststart"]).arg(&tmp);
                run_ffmpeg_progress(app, c, path, duration).map_err(|e2| format!("Conversion impossible : {e} / {e2}"))?;
                mode = "libx264".into();
            }
            fs::rename(&tmp, &out).map_err(err)?;
        }
        src = out;
    }

    // La forme d'onde arrive plus tard par l'événement « media-peaks » : l'import n'attend plus
    let peaks: Vec<f32> = if peaks_thread.is_some() {
        vec![]
    } else if has_audio {
        fs::read_to_string(&peaks_file).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
    } else {
        vec![]
    };
    Ok(MediaInfo { kind: kind.into(), duration, width: w, height: hh, fps, has_audio, src: src.to_string_lossy().into(), peaks, mode })
}

/// Version lue à l'envers d'une vidéo (clips courts).
fn make_reverse(app: &AppHandle, path: &str, has_audio: bool) -> Result<String, String> {
    let mut h = DefaultHasher::new();
    path.hash(&mut h);
    "reverse".hash(&mut h);
    let dir = cache_dir(app)?;
    let out = dir.join(format!("{:016x}.rev.mp4", h.finish()));
    if !out.exists() {
        let tmp = dir.join(format!("{:016x}.rev.part.mp4", h.finish()));
        let mut c = cmd(&ffbin(app, "ffmpeg"));
        c.args(["-y", "-v", "error", "-i", path, "-vf", "reverse"]);
        if has_audio {
            c.args(["-af", "areverse", "-c:a", "aac", "-b:a", "192k"]);
        } else {
            c.arg("-an");
        }
        c.args(video_encode_args(app));
        c.args(["-movflags", "+faststart"]).arg(&tmp);
        let st = c.stdout(Stdio::null()).stderr(Stdio::null()).status().map_err(err)?;
        if !st.success() {
            let _ = fs::remove_file(&tmp);
            return Err("Inversion impossible (clip trop long ?)".into());
        }
        fs::rename(&tmp, &out).map_err(err)?;
    }
    Ok(out.to_string_lossy().into())
}

#[tauri::command]
async fn reverse_media(app: AppHandle, path: String, has_audio: bool) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || make_reverse(&app, &path, has_audio))
        .await
        .map_err(err)?
}

#[tauri::command]
fn encoder_info(app: AppHandle) -> String {
    hw_encoder(&app).unwrap_or("libx264").to_string()
}

#[tauri::command]
async fn prepare_media(app: AppHandle, path: String, hevc: Option<bool>) -> Result<MediaInfo, String> {
    tauri::async_runtime::spawn_blocking(move || prepare(&app, &path, hevc.unwrap_or(false)))
        .await
        .map_err(err)?
}

#[derive(Serialize)]
struct Strip {
    src: String,
    count: u32,
}

/// Bande d'images (filmstrip) pour l'affichage des clips vidéo dans la timeline.
fn make_strip(app: &AppHandle, path: &str, duration: f64) -> Result<Strip, String> {
    let count = ((duration * 2.0).ceil() as u32).clamp(2, 90);
    let mut h = DefaultHasher::new();
    path.hash(&mut h);
    count.hash(&mut h);
    let out = cache_dir(app)?.join(format!("{:016x}.strip.jpg", h.finish()));
    if !out.exists() {
        let rate = count as f64 / duration.max(0.1);
        let vf = format!("fps={rate:.5},scale=160:90:force_original_aspect_ratio=increase,crop=160:90,tile={count}x1");
        let st = cmd(&ffbin(app, "ffmpeg"))
            .args(["-y", "-v", "error", "-skip_frame", "nokey", "-i", path, "-vf", &vf, "-fps_mode", "cfr", "-frames:v", "1", "-q:v", "5"])
            .arg(&out)
            .status()
            .map_err(err)?;
        if !st.success() {
            return Err("Bande d'images impossible".into());
        }
    }
    Ok(Strip { src: out.to_string_lossy().into(), count })
}

#[tauri::command]
async fn filmstrip(app: AppHandle, path: String, duration: f64) -> Result<Strip, String> {
    tauri::async_runtime::spawn_blocking(move || make_strip(&app, &path, duration))
        .await
        .map_err(err)?
}

#[tauri::command]
fn clear_cache(app: AppHandle) -> Result<u64, String> {
    let d = cache_dir(&app)?;
    let mut freed = 0;
    for e in fs::read_dir(&d).map_err(err)?.flatten() {
        freed += e.metadata().map(|m| m.len()).unwrap_or(0);
        let _ = fs::remove_file(e.path());
    }
    Ok(freed)
}

/* ----------------------------------------------------------------- projets */

#[tauri::command]
fn list_projects(app: AppHandle) -> Result<Vec<Value>, String> {
    let d = data_dir(&app, "projets")?;
    let mut v = Vec::new();
    for e in fs::read_dir(&d).map_err(err)?.flatten() {
        let p = e.path();
        if p.extension().map(|x| x == "json").unwrap_or(false) {
            if let Ok(s) = fs::read_to_string(&p) {
                if let Ok(j) = serde_json::from_str::<Value>(&s) {
                    v.push(serde_json::json!({
                        "id": j["id"], "name": j["name"], "updated": j["updated"],
                        "thumb": j["thumb"], "fmt": j["fmt"], "duration": j["duration"]
                    }));
                }
            }
        }
    }
    v.sort_by(|a, b| b["updated"].as_f64().unwrap_or(0.0).total_cmp(&a["updated"].as_f64().unwrap_or(0.0)));
    Ok(v)
}

fn safe_id(id: &str) -> Result<&str, String> {
    if id.is_empty() || !id.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err("Identifiant de projet invalide".into());
    }
    Ok(id)
}

#[tauri::command]
fn save_project(app: AppHandle, id: String, data: String) -> Result<(), String> {
    let d = data_dir(&app, "projets")?;
    write_atomic(&d.join(format!("{}.json", safe_id(&id)?)), data.as_bytes())
}

#[tauri::command]
fn load_project(app: AppHandle, id: String) -> Result<String, String> {
    let d = data_dir(&app, "projets")?;
    fs::read_to_string(d.join(format!("{}.json", safe_id(&id)?))).map_err(err)
}

#[tauri::command]
fn delete_project(app: AppHandle, id: String) -> Result<(), String> {
    let d = data_dir(&app, "projets")?;
    fs::remove_file(d.join(format!("{}.json", safe_id(&id)?))).map_err(err)
}

#[tauri::command]
fn write_text(path: String, data: String) -> Result<(), String> {
    write_atomic(Path::new(&path), data.as_bytes())
}

#[tauri::command]
fn read_text(path: String) -> Result<String, String> {
    fs::read_to_string(path).map_err(err)
}

#[tauri::command]
fn write_base64(path: String, data: String) -> Result<(), String> {
    let b = base64::engine::general_purpose::STANDARD.decode(data).map_err(err)?;
    fs::write(path, b).map_err(err)
}

/* ------------------------------------------------------------------ export */

struct Exp {
    child: Child,
    stdin: Option<ChildStdin>,
    out: PathBuf,
    log: PathBuf,
}

#[derive(Default)]
struct ExpState(Mutex<Option<Exp>>);

#[derive(Deserialize)]
struct AudioClip {
    path: String,
    start: f64,
    inp: f64,
    dur: f64,
    speed: f64,
    volume: f64,
    fade_in: f64,
    fade_out: f64,
    #[serde(default)]
    denoise: bool,
    #[serde(default)]
    voice: bool,
}

#[derive(Deserialize)]
struct ExportOpts {
    out: String,
    width: u32,
    height: u32,
    fps: u32,
    duration: f64,
    codec: String,   // h264 | h265 | vp9 | gif | mp3
    quality: String, // low | high | max
    audio: Vec<AudioClip>,
    /// Débit vidéo imposé (kbit/s) pour viser une taille de fichier
    #[serde(default)]
    bitrate: Option<u32>,
    /// Normalisation du volume (norme des réseaux sociaux)
    #[serde(default)]
    loudnorm: bool,
}

fn atempo(mut s: f64) -> String {
    let mut f = Vec::new();
    while s > 2.0 {
        f.push("atempo=2.0".to_string());
        s /= 2.0;
    }
    while s < 0.5 {
        f.push("atempo=0.5".to_string());
        s /= 0.5;
    }
    if (s - 1.0).abs() > 1e-4 {
        f.push(format!("atempo={s:.5}"));
    }
    f.join(",")
}

#[tauri::command]
fn export_start(app: AppHandle, state: State<'_, ExpState>, opts: ExportOpts) -> Result<(), String> {
    let mut g = state.0.lock().map_err(err)?;
    if let Some(mut old) = g.take() {
        let _ = old.child.kill();
    }
    let q = match opts.quality.as_str() {
        "low" => 2,
        "max" => 0,
        _ => 1,
    };
    let audio_only = opts.codec == "mp3";
    let with_audio = !opts.audio.is_empty() && opts.codec != "gif";
    let mut a: Vec<String> = vec!["-y".into(), "-v".into(), "error".into()];
    if !audio_only {
        a.extend(
            ["-f", "image2pipe", "-framerate", &opts.fps.to_string(), "-c:v", "mjpeg", "-i", "-"]
                .map(String::from),
        );
    }
    let base = if audio_only { 0 } else { 1 };
    if with_audio {
        for c in &opts.audio {
            a.push("-i".into());
            a.push(c.path.clone());
        }
        let mut fc = Vec::new();
        let mut labels = String::new();
        for (i, c) in opts.audio.iter().enumerate() {
            let mut f = vec![
                format!("atrim=start={:.4}:duration={:.4}", c.inp, c.dur * c.speed),
                "asetpts=PTS-STARTPTS".into(),
            ];
            let t = atempo(c.speed);
            if !t.is_empty() {
                f.push(t);
            }
            if c.denoise {
                f.push("afftdn=nf=-25".into());
            }
            if c.voice {
                f.push("highpass=f=80,acompressor=threshold=-18dB:ratio=3:attack=5:release=80,equalizer=f=3000:t=q:w=1:g=3".into());
            }
            f.push(format!("volume={:.3}", c.volume));
            if c.fade_in > 0.0 {
                f.push(format!("afade=t=in:st=0:d={:.3}", c.fade_in));
            }
            if c.fade_out > 0.0 {
                f.push(format!("afade=t=out:st={:.3}:d={:.3}", (c.dur - c.fade_out).max(0.0), c.fade_out));
            }
            let ms = (c.start * 1000.0).round() as i64;
            f.push(format!("adelay={ms}:all=1"));
            fc.push(format!("[{}:a:0]{}[a{i}]", base + i, f.join(",")));
            labels.push_str(&format!("[a{i}]"));
        }
        let norm = if opts.loudnorm { ",loudnorm=I=-14:TP=-1.5:LRA=11" } else { "" };
        fc.push(format!(
            "{labels}amix=inputs={}:normalize=0:dropout_transition=0,alimiter=limit=0.97{norm},aresample=48000[aout]",
            opts.audio.len()
        ));
        a.push("-filter_complex".into());
        a.push(fc.join(";"));
        if !audio_only {
            a.extend(["-map", "0:v"].map(String::from));
        }
        a.extend(["-map", "[aout]"].map(String::from));
    }
    // Contrôle du débit : qualité constante, ou débit cible pour viser une taille
    let rc = |crf: &str| -> Vec<String> {
        match opts.bitrate {
            Some(b) => vec![
                "-b:v".into(), format!("{b}k"),
                "-maxrate".into(), format!("{}k", b * 3 / 2),
                "-bufsize".into(), format!("{}k", b * 2),
            ],
            None => vec!["-crf".into(), crf.into()],
        }
    };
    match opts.codec.as_str() {
        "h265" => {
            a.extend(["-c:v", "libx265", "-preset", "medium"].map(String::from));
            a.extend(rc(["20", "24", "29"][q]));
            a.extend(["-tag:v", "hvc1", "-pix_fmt", "yuv420p"].map(String::from));
        }
        "vp9" => {
            a.extend(["-c:v", "libvpx-vp9"].map(String::from));
            if opts.bitrate.is_none() {
                a.extend(["-b:v", "0"].map(String::from));
            }
            a.extend(rc(["22", "30", "37"][q]));
            a.extend(["-row-mt", "1", "-deadline", "good", "-cpu-used", "4", "-pix_fmt", "yuv420p"].map(String::from));
        }
        "gif" => {
            let w = opts.width.min(720);
            a.push("-vf".into());
            a.push(format!("fps={},scale={w}:-2:flags=lanczos,split[x][y];[x]palettegen=stats_mode=diff[p];[y][p]paletteuse=dither=bayer:bayer_scale=4", opts.fps.min(20)));
            a.push("-loop".into());
            a.push("0".into());
        }
        "mp3" => {
            a.extend(["-c:a", "libmp3lame", "-b:a", "320k"].map(String::from));
        }
        _ => {
            a.extend(["-c:v", "libx264", "-preset", "medium"].map(String::from));
            a.extend(rc(["17", "20", "25"][q]));
            a.extend(["-pix_fmt", "yuv420p", "-profile:v", "high"].map(String::from));
        }
    }
    if with_audio && !audio_only {
        let ab = if opts.bitrate.is_some() { "128k" } else { "256k" };
        if opts.codec == "vp9" {
            a.extend(["-c:a", "libopus", "-b:a", if opts.bitrate.is_some() { "96k" } else { "192k" }].map(String::from));
        } else {
            a.extend(["-c:a", "aac", "-b:a", ab].map(String::from));
        }
    }
    if opts.codec == "h264" || opts.codec == "h265" {
        a.extend(["-movflags", "+faststart"].map(String::from));
    }
    a.push("-t".into());
    a.push(format!("{:.3}", opts.duration));
    a.push(opts.out.clone());

    let log = std::env::temp_dir().join("kadr-export.log");
    let logf = File::create(&log).map_err(err)?;
    let mut c = cmd(&ffbin(&app, "ffmpeg"));
    c.args(&a).stderr(Stdio::from(logf)).stdout(Stdio::null());
    c.stdin(if audio_only { Stdio::null() } else { Stdio::piped() });
    let mut child = c.spawn().map_err(|e| format!("FFmpeg introuvable : {e}"))?;
    let stdin = child.stdin.take();
    let _ = (opts.width, opts.height);
    *g = Some(Exp { child, stdin, out: PathBuf::from(&opts.out), log });
    Ok(())
}

#[tauri::command]
async fn export_frame(state: State<'_, ExpState>, request: Request<'_>) -> Result<(), String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("Image manquante".into());
    };
    let mut g = state.0.lock().map_err(err)?;
    let e = g.as_mut().ok_or("Aucun export en cours")?;
    let si = e.stdin.as_mut().ok_or("Flux fermé")?;
    si.write_all(bytes).map_err(|_| {
        let l = fs::read_to_string(&e.log).unwrap_or_default();
        format!("FFmpeg s'est arrêté : {}", l.lines().last().unwrap_or(""))
    })
}

#[tauri::command]
async fn export_finish(state: State<'_, ExpState>) -> Result<String, String> {
    let e = state.0.lock().map_err(err)?.take();
    let Some(mut e) = e else { return Err("Aucun export en cours".into()) };
    drop(e.stdin.take());
    let st = tauri::async_runtime::spawn_blocking(move || {
        let r = e.child.wait();
        (r, e.out, e.log)
    })
    .await
    .map_err(err)?;
    let (r, out, log) = st;
    let ok = r.map(|s| s.success()).unwrap_or(false);
    if ok {
        Ok(out.to_string_lossy().into())
    } else {
        let l = fs::read_to_string(&log).unwrap_or_default();
        Err(format!("Échec de l'export : {}", l.lines().rev().take(3).collect::<Vec<_>>().join(" | ")))
    }
}

#[tauri::command]
fn export_cancel(state: State<'_, ExpState>) -> Result<(), String> {
    if let Some(mut e) = state.0.lock().map_err(err)?.take() {
        drop(e.stdin.take());
        let _ = e.child.kill();
        let _ = e.child.wait();
        let _ = fs::remove_file(&e.out);
    }
    Ok(())
}

/* ------------------------------------------- protocole « media » (lecture) */

fn pct_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn mime_of(p: &Path) -> &'static str {
    match p.extension().map(|e| e.to_string_lossy().to_lowercase()).as_deref() {
        Some("mp4") | Some("m4v") | Some("mov") => "video/mp4",
        Some("m4a") => "audio/mp4",
        Some("webm") => "video/webm",
        Some("mp3") => "audio/mpeg",
        Some("wav") => "audio/wav",
        Some("png") => "image/png",
        Some("jpg") | Some("jpeg") | Some("jfif") => "image/jpeg",
        Some("gif") => "image/gif",
        Some("webp") => "image/webp",
        Some("bmp") => "image/bmp",
        Some("avif") => "image/avif",
        Some("svg") => "image/svg+xml",
        _ => "application/octet-stream",
    }
}

fn serve(req: &tauri::http::Request<Vec<u8>>) -> Response<Vec<u8>> {
    let bad = |s: StatusCode| {
        Response::builder()
            .status(s)
            .header("Access-Control-Allow-Origin", "*")
            .body(Vec::new())
            .unwrap()
    };
    let path = pct_decode(req.uri().path().trim_start_matches('/'));
    let p = Path::new(&path);
    let Ok(mut f) = File::open(p) else { return bad(StatusCode::NOT_FOUND) };
    let len = f.metadata().map(|m| m.len()).unwrap_or(0);
    let mime = mime_of(p);
    let range = req
        .headers()
        .get(header::RANGE)
        .and_then(|v| v.to_str().ok())
        .and_then(|r| r.strip_prefix("bytes="))
        .map(|r| r.split(',').next().unwrap_or("").to_string());
    const CHUNK: u64 = 4 * 1024 * 1024;
    if let Some(r) = range {
        let (a, b) = r.split_once('-').unwrap_or(("0", ""));
        let (start, end) = if a.is_empty() {
            let n: u64 = b.parse().unwrap_or(0);
            (len.saturating_sub(n), len.saturating_sub(1))
        } else {
            let s: u64 = a.parse().unwrap_or(0);
            let e: u64 = if b.is_empty() { (s + CHUNK - 1).min(len.saturating_sub(1)) } else { b.parse::<u64>().unwrap_or(len - 1).min(len.saturating_sub(1)) };
            (s, e)
        };
        if start >= len || end < start {
            return Response::builder()
                .status(StatusCode::RANGE_NOT_SATISFIABLE)
                .header(header::CONTENT_RANGE, format!("bytes */{len}"))
                .header("Access-Control-Allow-Origin", "*")
                .body(Vec::new())
                .unwrap();
        }
        let n = (end - start + 1) as usize;
        let mut buf = vec![0u8; n];
        if f.seek(SeekFrom::Start(start)).is_err() || f.read_exact(&mut buf).is_err() {
            return bad(StatusCode::INTERNAL_SERVER_ERROR);
        }
        return Response::builder()
            .status(StatusCode::PARTIAL_CONTENT)
            .header(header::CONTENT_TYPE, mime)
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CONTENT_RANGE, format!("bytes {start}-{end}/{len}"))
            .header(header::CONTENT_LENGTH, n.to_string())
            .header("Access-Control-Allow-Origin", "*")
            .body(buf)
            .unwrap();
    }
    let mut buf = Vec::with_capacity(len as usize);
    if f.read_to_end(&mut buf).is_err() {
        return bad(StatusCode::INTERNAL_SERVER_ERROR);
    }
    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, mime)
        .header(header::ACCEPT_RANGES, "bytes")
        .header("Access-Control-Allow-Origin", "*")
        .body(buf)
        .unwrap()
}

/* ----------------------------------------------------------------- lancement */

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(ExpState::default())
        .setup(|app| {
            if let Some(w) = app.get_webview_window("main") {
                if std::env::var("KADR_HIDDEN").is_err() {
                    let _ = w.maximize();
                    let _ = w.show();
                }
            }
            Ok(())
        })
        .register_asynchronous_uri_scheme_protocol("media", |_ctx, request, responder| {
            std::thread::spawn(move || responder.respond(serve(&request)));
        })
        .invoke_handler(tauri::generate_handler![
            check_ffmpeg,
            prepare_media,
            filmstrip,
            reverse_media,
            encoder_info,
            clear_cache,
            list_projects,
            save_project,
            load_project,
            delete_project,
            write_text,
            read_text,
            write_base64,
            export_start,
            export_frame,
            export_finish,
            export_cancel
        ])
        .run(tauri::generate_context!())
        .expect("erreur au lancement de Kadr");
}
