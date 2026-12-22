# NixOS package for English Desk, wrapped from the release AppImage.
# Build: nix-build packaging/nix --arg appimage ./English-Desk-0.2.0-linux-x86_64.AppImage
{
  lib,
  appimageTools,
  appimage,
  version ? "0.2.0",
}:
let
  pname = "english-desk";
  src = appimage;
  contents = appimageTools.extractType2 { inherit pname version src; };
in
appimageTools.wrapType2 {
  inherit pname version src;
  # The Nix store is read-only: updates come from a new package, not the app.
  extraBwrapArgs = [ "--setenv ENGLISH_DESK_DISABLE_UPDATES 1" ];
  # Chromium loads this library to reach the system's speech service.
  extraPkgs = pkgs: [ (pkgs.speechd-minimal or pkgs.speechd) ];
  extraInstallCommands = ''
    install -Dm444 ${contents}/english-desk.desktop \
      $out/share/applications/english-desk.desktop
    substituteInPlace $out/share/applications/english-desk.desktop \
      --replace-fail 'Exec=AppRun --no-sandbox %U' 'Exec=english-desk %U'
    cp -r ${contents}/usr/share/icons $out/share/icons
  '';
  meta = {
    description = "Kişisel İngilizce çalışma masası";
    homepage = "https://github.com/Teknoloji-Filozoflari/English-Desk";
    license = lib.licenses.gpl3Plus;
    platforms = [ "x86_64-linux" ];
    mainProgram = "english-desk";
  };
}
