// Masque la console Windows en version finale
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    kadr_lib::run()
}
