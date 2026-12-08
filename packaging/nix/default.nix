{
  pkgs ? import <nixpkgs> { },
  appimage,
}:
pkgs.callPackage ./package.nix { appimage = /. + appimage; }
