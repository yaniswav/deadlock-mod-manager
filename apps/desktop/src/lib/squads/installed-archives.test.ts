import { describe, expect, it } from "bun:test";
import type { ModDownloadItem, ModFile } from "@/types/mods";
import { installedArchives } from "./installed-archives";

const download = (name: string): ModDownloadItem => ({
  name,
  url: `https://files.example/${name}`,
  size: 1,
  createdAt: null,
  updatedAt: null,
  md5Checksum: null,
});

const treeFile = (name: string, archive_name: string): ModFile => ({
  name,
  path: name,
  size: 1,
  is_selected: true,
  archive_name,
});

const tree = (files: ModFile[]) => ({
  files,
  total_files: files.length,
  has_multiple_files: files.length > 1,
});

describe("installed archives", () => {
  it("finds the one archive of a two-file mod that was installed with nothing selected", () => {
    const violet = {
      downloads: [
        download("violet_blouse.rar"),
        download("violet_blouse___apron.rar"),
      ],
    };
    expect(installedArchives(violet, ["pak03-violet-blouse_dir.vpk"])).toEqual([
      "violet_blouse.rar",
    ]);
    // violet_blouse.rar with an `apron` folder gives the same name.
    expect(
      installedArchives(violet, [
        "pak03-violet-blouse_dir.vpk",
        "pak03-violet-blouse-apron_dir.vpk",
      ]),
    ).toBeNull();
  });

  it("says nothing when more than one archive can explain a name", () => {
    const colors = { downloads: [download("Red.zip"), download("Blue.zip")] };
    // Red.zip/blue/pak01_dir.vpk, or a pak01-red_dir.vpk in Blue.zip.
    expect(installedArchives(colors, ["pak01-red-blue_dir.vpk"])).toBeNull();
    expect(installedArchives(colors, ["pak01-blue-red_dir.vpk"])).toBeNull();
    expect(installedArchives(colors, ["pak01-red-2_dir.vpk"])).toEqual([
      "Red.zip",
    ]);
    expect(
      installedArchives(
        {
          ...colors,
          installedFileTree: tree([
            treeFile("pak01_dir.vpk", "Red.zip"),
            treeFile("pak01_dir.vpk", "Blue.zip"),
          ]),
        },
        ["pak01_dir.vpk"],
      ),
    ).toBeNull();
  });

  it("finds every archive of a three-file mod when the selection names only one", () => {
    const jirai = {
      downloads: [
        download("minajaeflare_alt_makeup_60a3a.zip"),
        download("minajaeflare_no_icons_d9299.zip"),
        download("minajaeflare_base_4cbe9.zip"),
      ],
      installedFileTree: tree([
        treeFile("pak14_dir.vpk", "minajaeflare_alt_makeup_60a3a.zip"),
        treeFile(
          "pak14-minajaeflare-alt-makeup-60a3a-minajaeflare-alt-m_dir.vpk",
          "",
        ),
        treeFile(
          "pak14-minajaeflare-no-icons-d9299-minajaeflare-no-icon_dir.vpk",
          "",
        ),
        treeFile("pak14-minajaeflare-base-4cbe9-minajaeflare-base_dir.vpk", ""),
      ]),
    };
    const expected = [
      "minajaeflare_alt_makeup_60a3a.zip",
      "minajaeflare_base_4cbe9.zip",
      "minajaeflare_no_icons_d9299.zip",
    ];
    expect(installedArchives(jirai, undefined)).toEqual(expected);
    expect(
      installedArchives(
        jirai,
        jirai.installedFileTree.files.map((file) => file.name),
      ),
    ).toEqual(expected);
  });

  it("leaves a single-file mod to its recorded selection", () => {
    expect(
      installedArchives({ downloads: [download("skin.zip")] }, [
        "pak01-skin_dir.vpk",
      ]),
    ).toBeNull();
  });

  it("says nothing when any installed file cannot be traced to an archive", () => {
    const chidori = {
      downloads: [
        download("chidorigraveswithvoice_c178d.rar"),
        download("chidorigravesnovoice.rar"),
      ],
    };
    expect(
      installedArchives(chidori, [
        "chidori_persona_3_reload_as_graves_dir.vpk",
        "chidorigraves_dir.vpk",
      ]),
    ).toBeNull();
    expect(installedArchives(chidori, ["pak01_dir.vpk"])).toBeNull();
    expect(installedArchives(chidori, [])).toBeNull();
  });
});
