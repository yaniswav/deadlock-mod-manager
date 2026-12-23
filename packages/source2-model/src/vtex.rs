use crate::error::{Result, Source2Error};
use crate::resource::Resource;

/// Source 2 texture pixel formats (`VTexFormat`).
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[repr(u8)]
pub enum VtexFormat {
    Unknown = 0,
    Dxt1 = 1,
    Dxt5 = 2,
    I8 = 3,
    Rgba8888 = 4,
    R16 = 5,
    Rg1616 = 6,
    Rgba16161616 = 7,
    R16f = 8,
    Rg1616f = 9,
    Rgba16161616f = 10,
    R32f = 11,
    Rg3232f = 12,
    Rgb323232f = 13,
    Rgba32323232f = 14,
    JpegRgba8888 = 15,
    PngRgba8888 = 16,
    JpegDxt5 = 17,
    PngDxt5 = 18,
    Bc6h = 19,
    Bc7 = 20,
    Ati2n = 21, // BC5
    Ia88 = 22,
    Etc2 = 23,
    Etc2Eac = 24,
    R11Eac = 25,
    Rg11Eac = 26,
    Ati1n = 27, // BC4
    Bgra8888 = 28,
}

impl VtexFormat {
    fn from_u8(v: u8) -> VtexFormat {
        use VtexFormat::*;
        match v {
            1 => Dxt1,
            2 => Dxt5,
            3 => I8,
            4 => Rgba8888,
            5 => R16,
            6 => Rg1616,
            7 => Rgba16161616,
            8 => R16f,
            9 => Rg1616f,
            10 => Rgba16161616f,
            11 => R32f,
            12 => Rg3232f,
            13 => Rgb323232f,
            14 => Rgba32323232f,
            15 => JpegRgba8888,
            16 => PngRgba8888,
            17 => JpegDxt5,
            18 => PngDxt5,
            19 => Bc6h,
            20 => Bc7,
            21 => Ati2n,
            22 => Ia88,
            23 => Etc2,
            24 => Etc2Eac,
            25 => R11Eac,
            26 => Rg11Eac,
            27 => Ati1n,
            28 => Bgra8888,
            _ => Unknown,
        }
    }

    /// Formats whose on-disk mip data is a self-contained PNG or JPEG file
    /// rather than raw/block-compressed pixels. Source 2 uses these for card and
    /// portrait art (e.g. `panorama/images/heroes/<hero>_card_psd.vtex_c`); the
    /// blob decodes straight to RGBA with an image codec.
    fn is_embedded_image(self) -> bool {
        use VtexFormat::*;
        matches!(self, PngRgba8888 | JpegRgba8888 | PngDxt5 | JpegDxt5)
    }

    fn is_block_compressed(self) -> bool {
        use VtexFormat::*;
        matches!(self, Dxt1 | Dxt5 | Bc6h | Bc7 | Ati1n | Ati2n)
    }

    /// Bytes occupied by a single mip level of the given dimensions.
    pub(crate) fn mip_byte_size(self, width: u32, height: u32) -> Result<usize> {
        use VtexFormat::*;
        let blocks = |w: u32, h: u32| (w as usize).div_ceil(4) * (h as usize).div_ceil(4);
        let pixels = width as usize * height as usize;
        let bytes = match self {
            Dxt1 | Ati1n => blocks(width, height) * 8,
            Dxt5 | Ati2n | Bc6h | Bc7 => blocks(width, height) * 16,
            Rgba8888 | Bgra8888 => pixels * 4,
            Ia88 => pixels * 2,
            I8 => pixels,
            Rgba16161616 | Rgba16161616f => pixels * 8,
            other => {
                return Err(Source2Error::UnsupportedFormat(format!("{other:?}")));
            }
        };
        Ok(bytes)
    }
}

#[derive(Debug, Clone)]
pub struct ExtraData {
    pub kind: u32,
    pub offset: usize,
    pub size: usize,
}

#[derive(Debug, Clone, PartialEq)]
pub struct SpriteSheetFrame {
    pub display_time: f32,
    pub cropped_min: [f32; 2],
    pub cropped_max: [f32; 2],
    pub uncropped_min: [f32; 2],
    pub uncropped_max: [f32; 2],
}

#[derive(Debug, Clone, PartialEq)]
pub struct SpriteSheetSequence {
    pub frames_per_second: f32,
    pub frames: Vec<SpriteSheetFrame>,
}

#[derive(Debug)]
pub struct VtexHeader {
    pub version: u16,
    pub flags: u16,
    pub width: u16,
    pub height: u16,
    pub depth: u16,
    pub format: VtexFormat,
    pub num_mip_levels: u8,
    pub extra: Vec<ExtraData>,
    /// Absolute offset (into the resource data buffer) where pixel data begins.
    pub data_offset: usize,
    /// Absolute offset of the DATA block start.
    pub block_offset: usize,
}

// VTexExtraData kinds used by Source 2.
const EXTRA_SHEET: u32 = 2;
const EXTRA_METADATA: u32 = 3;
const EXTRA_COMPRESSED_MIP_SIZE: u32 = 4;

/// Drops a compiled texture's largest mips until its longest side fits
/// `max_side`, without decoding or recompressing anything: mips are stored
/// smallest first, so the largest are the end of the file.
///
/// The result can stay larger than `max_side`: at least one mip is kept, and a
/// block-compressed one must be whole blocks. Returned as it came when the
/// layout is not exactly a header then plain mips, or when the picture fills
/// only part of its canvas.
pub fn limit_texture_size(mut data: Vec<u8>, max_side: u16) -> Vec<u8> {
    if let Some(cut) = mip_cut(&data, max_side) {
        data.truncate(cut.len);
        data[cut.block_offset + 20..cut.block_offset + 22]
            .copy_from_slice(&cut.width.to_le_bytes());
        data[cut.block_offset + 22..cut.block_offset + 24]
            .copy_from_slice(&cut.height.to_le_bytes());
        data[cut.block_offset + 27] = cut.mips;
    }
    data
}

struct MipCut {
    len: usize,
    block_offset: usize,
    width: u16,
    height: u16,
    mips: u8,
}

fn mip_cut(data: &[u8], max_side: u16) -> Option<MipCut> {
    let pixels = rd_u32(data, 0).ok()? as usize;
    let resource = Resource::parse(data.get(..pixels)?.to_vec()).ok()?;
    let header = VtexHeader::parse(&resource).ok()?;
    if header.depth != 1 || header.data_offset > pixels || header.is_part_of_its_canvas(data) {
        return None;
    }
    if header
        .extra
        .iter()
        .any(|e| e.kind == EXTRA_COMPRESSED_MIP_SIZE)
    {
        return None;
    }
    let side = |full: u16, level: u8| full.checked_shr(level.into()).unwrap_or(0).max(1);
    let mut sizes = Vec::with_capacity(header.num_mip_levels.into());
    for level in 0..header.num_mip_levels {
        let (width, height) = (side(header.width, level), side(header.height, level));
        sizes.push(
            header
                .format
                .mip_byte_size(width.into(), height.into())
                .ok()?,
        );
    }
    if pixels + sizes.iter().sum::<usize>() != data.len() {
        return None;
    }
    let fits = |level: &u8| side(header.width, *level).max(side(header.height, *level)) <= max_side;
    let last = header.num_mip_levels.checked_sub(1)?;
    // Direct3D only creates a block-compressed texture from whole blocks.
    let creatable = |level: &u8| {
        !header.format.is_block_compressed()
            || (side(header.width, *level) % 4 == 0 && side(header.height, *level) % 4 == 0)
    };
    let wanted = (0..last).find(fits).unwrap_or(last);
    let level = (0..=wanted).rev().find(creatable)?;
    (level > 0).then(|| MipCut {
        len: data.len() - sizes[..usize::from(level)].iter().sum::<usize>(),
        block_offset: header.block_offset,
        width: side(header.width, level),
        height: side(header.height, level),
        mips: header.num_mip_levels - level,
    })
}

/// A fully decoded texture, RGBA8, top mip only.
pub struct DecodedTexture {
    pub width: u32,
    pub height: u32,
    /// RGBA8, row-major, `width * height * 4` bytes.
    pub rgba: Vec<u8>,
}

fn rd_u16(d: &[u8], p: usize) -> Result<u16> {
    d.get(p..p + 2)
        .map(|b| u16::from_le_bytes(b.try_into().unwrap()))
        .ok_or_else(|| Source2Error::Resource("vtex u16 oob".into()))
}
fn rd_u32(d: &[u8], p: usize) -> Result<u32> {
    d.get(p..p + 4)
        .map(|b| u32::from_le_bytes(b.try_into().unwrap()))
        .ok_or_else(|| Source2Error::Resource("vtex u32 oob".into()))
}

fn rd_f32(d: &[u8], p: usize) -> Result<f32> {
    d.get(p..p + 4)
        .map(|b| f32::from_le_bytes(b.try_into().unwrap()))
        .ok_or_else(|| Source2Error::Resource("vtex f32 oob".into()))
}

impl VtexHeader {
    /// Parse the DATA block of a `.vtex_c` resource.
    pub fn parse(res: &Resource) -> Result<VtexHeader> {
        let block = res
            .block("DATA")
            .ok_or_else(|| Source2Error::Resource("no DATA block".into()))?;
        let d = &res.data;
        let base = block.offset;

        if block.size < 40 || res.block_bytes("DATA").is_none() {
            return Err(Source2Error::Resource("vtex header out of bounds".into()));
        }

        let version = rd_u16(d, base)?;
        let flags = rd_u16(d, base + 2)?;
        // reflectivity: 4 x f32 at base+4 .. base+20
        let width = rd_u16(d, base + 20)?;
        let height = rd_u16(d, base + 22)?;
        let depth = rd_u16(d, base + 24)?;
        let format = VtexFormat::from_u8(d[base + 26]);
        let num_mip_levels = d[base + 27];
        // picmip0res u32 at base+28
        let extra_data_offset = rd_u32(d, base + 32)? as usize;
        let extra_data_count = rd_u32(d, base + 36)? as usize;
        // position now conceptually at base+40 (after both u32 fields)

        // The extra-data table starts relative to the extra_data_offset field
        // (base+32): table_start = (base+32) + extra_data_offset.
        let table_start = base + 32 + extra_data_offset;
        if table_start > d.len() || extra_data_count > d.len().saturating_sub(table_start) / 12 {
            return Err(Source2Error::Resource(
                "vtex extra-data table out of bounds".into(),
            ));
        }
        let mut extra = Vec::with_capacity(extra_data_count);
        let mut entry_pos = table_start;
        for _ in 0..extra_data_count {
            let kind = rd_u32(d, entry_pos)?;
            let off_field = entry_pos + 4;
            let rel = rd_u32(d, off_field)? as usize;
            let size = rd_u32(d, entry_pos + 8)? as usize;
            extra.push(ExtraData {
                kind,
                offset: off_field + rel,
                size,
            });
            entry_pos += 12;
        }

        // Pixel data begins after the fixed header (40 bytes) plus the extra-data
        // table and any inline extra-data payloads.
        let header_end = base + 40;
        let extra_end = extra
            .iter()
            .map(|e| e.offset + e.size)
            .max()
            .unwrap_or(header_end)
            .max(entry_pos);
        let data_offset = extra_end.max(header_end);

        Ok(VtexHeader {
            version,
            flags,
            width,
            height,
            depth,
            format,
            num_mip_levels,
            extra,
            data_offset,
            block_offset: base,
        })
    }

    /// Whether the picture fills only part of the texture. Its size is then
    /// recorded in pixels, which a smaller texture would no longer match.
    fn is_part_of_its_canvas(&self, data: &[u8]) -> bool {
        self.extra
            .iter()
            .filter(|e| e.kind == EXTRA_METADATA)
            .any(|e| {
                match (rd_u16(data, e.offset + 2), rd_u16(data, e.offset + 4)) {
                    // 0 and 1 stand for no recorded size.
                    (Ok(width), Ok(height)) => {
                        width > 1 && height > 1 && (width < self.width || height < self.height)
                    }
                    _ => true,
                }
            })
    }

    pub fn sprite_sheet_sequences(&self, data: &[u8]) -> Result<Vec<SpriteSheetSequence>> {
        let Some(extra) = self.extra.iter().find(|extra| extra.kind == EXTRA_SHEET) else {
            return Ok(Vec::new());
        };
        let bytes = data
            .get(extra.offset..extra.offset + extra.size)
            .ok_or_else(|| Source2Error::Resource("vtex sheet data oob".into()))?;
        if rd_u32(bytes, 0)? != 8 {
            return Err(Source2Error::UnsupportedFormat(
                "unsupported vtex sprite sheet version".into(),
            ));
        }
        let sequence_count = rd_u32(bytes, 4)? as usize;
        if sequence_count > 256 || sequence_count > bytes.len().saturating_sub(8) / 32 {
            return Err(Source2Error::Resource("vtex sheet sequence limit".into()));
        }
        let mut header_pos = 8usize;
        let mut sequences = Vec::with_capacity(sequence_count);
        let mut remaining_frames = 16_384usize;
        for _ in 0..sequence_count {
            let frames_offset_field = header_pos + 8;
            let frames_offset = frames_offset_field + rd_u32(bytes, frames_offset_field)? as usize;
            let frame_count = rd_u32(bytes, header_pos + 12)? as usize;
            if frame_count > remaining_frames
                || frame_count > bytes.len().saturating_sub(frames_offset) / 12
            {
                return Err(Source2Error::Resource("vtex sheet frame limit".into()));
            }
            remaining_frames -= frame_count;
            let frames_per_second = rd_f32(bytes, header_pos + 16)?;
            if !frames_per_second.is_finite() {
                return Err(Source2Error::Resource(
                    "vtex sheet timing is not finite".into(),
                ));
            }
            header_pos += 32;

            let mut frame_pos = frames_offset;
            let mut frames = Vec::with_capacity(frame_count);
            for _ in 0..frame_count {
                let display_time = rd_f32(bytes, frame_pos)?;
                if !display_time.is_finite() {
                    return Err(Source2Error::Resource(
                        "vtex sheet timing is not finite".into(),
                    ));
                }
                let image_offset_field = frame_pos + 4;
                let image_offset = image_offset_field + rd_u32(bytes, image_offset_field)? as usize;
                let image_count = rd_u32(bytes, frame_pos + 8)? as usize;
                if image_count > 0 {
                    let frame = SpriteSheetFrame {
                        display_time,
                        cropped_min: [
                            rd_f32(bytes, image_offset)?,
                            rd_f32(bytes, image_offset + 4)?,
                        ],
                        cropped_max: [
                            rd_f32(bytes, image_offset + 8)?,
                            rd_f32(bytes, image_offset + 12)?,
                        ],
                        uncropped_min: [
                            rd_f32(bytes, image_offset + 16)?,
                            rd_f32(bytes, image_offset + 20)?,
                        ],
                        uncropped_max: [
                            rd_f32(bytes, image_offset + 24)?,
                            rd_f32(bytes, image_offset + 28)?,
                        ],
                    };
                    if frame
                        .cropped_min
                        .iter()
                        .chain(&frame.cropped_max)
                        .chain(&frame.uncropped_min)
                        .chain(&frame.uncropped_max)
                        .any(|value| !value.is_finite())
                    {
                        return Err(Source2Error::Resource("vtex sheet UV is not finite".into()));
                    }
                    frames.push(frame);
                }
                frame_pos += 12;
            }
            sequences.push(SpriteSheetSequence {
                frames_per_second,
                frames,
            });
        }
        Ok(sequences)
    }

    /// Compressed mip sizes if the COMPRESSED_MIP_SIZE extra-data block is
    /// present, with where the mip data starts: right after the size array,
    /// which sits between the extra-data headers and the pixels.
    fn compressed_mip_sizes(&self, data: &[u8]) -> Option<(Vec<usize>, usize)> {
        let e = self
            .extra
            .iter()
            .find(|e| e.kind == EXTRA_COMPRESSED_MIP_SIZE)?;
        // layout (as ValveResourceFormat reads it): u32 compressed flag, u32
        // offset to the size array relative to this field, u32 mip count.
        if rd_u32(data, e.offset).ok()? != 1 {
            return None;
        }
        let sizes_at = e.offset + 4 + rd_u32(data, e.offset + 4).ok()? as usize;
        let count = rd_u32(data, e.offset + 8).ok()? as usize;
        if count > usize::from(self.num_mip_levels.max(1))
            || count > data.len().saturating_sub(sizes_at) / 4
        {
            return None;
        }
        let mut sizes = Vec::with_capacity(count);
        for i in 0..count {
            sizes.push(rd_u32(data, sizes_at + i * 4).ok()? as usize);
        }
        Some((sizes, self.data_offset.max(sizes_at + count * 4)))
    }

    /// Stored bytes of one mip for an embedded-image format (PNG/JPEG). Each mip
    /// is a standalone image blob. When the COMPRESSED_MIP_SIZE table is present
    /// it gives each mip's stored length (mips are laid out smallest-first);
    /// otherwise the texture is single-mip and the blob spans the rest of DATA.
    fn embedded_mip_bytes<'a>(&self, data: &'a [u8], target_level: u32) -> Result<&'a [u8]> {
        let mips = self.num_mip_levels.max(1) as u32;
        let target_level = target_level.min(mips - 1);
        match self.compressed_mip_sizes(data) {
            Some((sizes, start)) => {
                let mut cursor = start;
                for level in (0..mips).rev() {
                    let stored = sizes.get(level as usize).copied().unwrap_or(0);
                    let slice = data
                        .get(cursor..cursor + stored)
                        .ok_or_else(|| Source2Error::Resource("embedded mip oob".into()))?;
                    if level == target_level {
                        return Ok(slice);
                    }
                    cursor += stored;
                }
                Err(Source2Error::Resource("no requested embedded mip".into()))
            }
            None => data
                .get(self.data_offset..)
                .ok_or_else(|| Source2Error::Resource("embedded data oob".into())),
        }
    }

    /// Extract and (if needed) LZ4-decompress one mip level.
    fn mip_bytes(&self, data: &[u8], target_level: u32) -> Result<Vec<u8>> {
        let mips = self.num_mip_levels.max(1) as u32;
        let target_level = target_level.min(mips - 1);
        let target_width = (self.width as u32 >> target_level).max(1);
        let target_height = (self.height as u32 >> target_level).max(1);
        let uncompressed_target = self.format.mip_byte_size(target_width, target_height)?;
        let (compressed_sizes, start) = match self.compressed_mip_sizes(data) {
            Some((sizes, start)) => (Some(sizes), start),
            None => (None, self.data_offset),
        };

        // Mips are stored smallest first. Compute the on-disk size of every mip,
        // then seek to the requested level.
        let mut on_disk: Vec<(usize /*uncompressed*/, usize /*stored*/)> =
            Vec::with_capacity(mips as usize);
        for level in 0..mips {
            let w = (self.width as u32 >> level).max(1);
            let h = (self.height as u32 >> level).max(1);
            let unc = self.format.mip_byte_size(w, h)?;
            let stored = compressed_sizes
                .as_ref()
                .and_then(|s| s.get(level as usize).copied())
                .unwrap_or(unc);
            on_disk.push((unc, stored));
        }

        // Stored order: level = mips-1 (smallest) .. 0 (largest).
        let mut cursor = start;
        let mut target: Option<Vec<u8>> = None;
        for level in (0..mips).rev() {
            let (unc, stored) = on_disk[level as usize];
            let slice = data
                .get(cursor..cursor + stored)
                .ok_or_else(|| Source2Error::Resource("mip data oob".into()))?;
            if level == target_level {
                let bytes = if stored != unc {
                    lz4_flex::block::decompress(slice, unc)
                        .map_err(|e| Source2Error::Decode(format!("lz4: {e}")))?
                } else {
                    slice.to_vec()
                };
                target = Some(bytes);
                break;
            }
            cursor += stored;
        }

        let bytes = target.ok_or_else(|| Source2Error::Resource("no requested mip".into()))?;
        if bytes.len() < uncompressed_target {
            return Err(Source2Error::Decode(format!(
                "mip short: {} < {}",
                bytes.len(),
                uncompressed_target
            )));
        }
        Ok(bytes)
    }

    /// Decode the top mip to RGBA8.
    pub fn decode(&self, data: &[u8]) -> Result<DecodedTexture> {
        self.decode_mip(data, 0)
    }

    /// Decode a mip no larger than `max_side` to RGBA8.
    pub fn decode_preview(&self, data: &[u8], max_side: u32) -> Result<DecodedTexture> {
        let mut level = 0;
        let mut width = self.width as u32;
        let mut height = self.height as u32;
        while level + 1 < self.num_mip_levels as u32 && width.max(height) > max_side {
            level += 1;
            width = (width >> 1).max(1);
            height = (height >> 1).max(1);
        }
        self.decode_mip(data, level)
    }

    fn decode_mip(&self, data: &[u8], level: u32) -> Result<DecodedTexture> {
        use VtexFormat::*;

        // Card / portrait art ships as an embedded PNG or JPEG; decode the blob
        // directly rather than treating it as raw pixels (which would fail the
        // mip-size math and drop the card entirely).
        if self.format.is_embedded_image() {
            let blob = self.embedded_mip_bytes(data, level)?;
            let img = image::load_from_memory(blob)
                .map_err(|e| Source2Error::Decode(format!("embedded image: {e}")))?
                .to_rgba8();
            return Ok(DecodedTexture {
                width: img.width(),
                height: img.height(),
                rgba: img.into_raw(),
            });
        }

        let w = (self.width as u32 >> level).max(1) as usize;
        let h = (self.height as u32 >> level).max(1) as usize;
        let raw = self.mip_bytes(data, level)?;
        let mut out = vec![0u32; w * h];

        let ok = match self.format {
            Dxt1 => texture2ddecoder::decode_bc1(&raw, w, h, &mut out),
            Dxt5 => texture2ddecoder::decode_bc3(&raw, w, h, &mut out),
            Bc7 => texture2ddecoder::decode_bc7(&raw, w, h, &mut out),
            Ati1n => texture2ddecoder::decode_bc4(&raw, w, h, &mut out),
            Ati2n => texture2ddecoder::decode_bc5(&raw, w, h, &mut out),
            Bc6h => texture2ddecoder::decode_bc6_unsigned(&raw, w, h, &mut out),
            Rgba8888 => {
                return Ok(DecodedTexture {
                    width: w as u32,
                    height: h as u32,
                    rgba: raw[..w * h * 4].to_vec(),
                });
            }
            Bgra8888 => {
                let mut rgba = raw[..w * h * 4].to_vec();
                for px in rgba.chunks_exact_mut(4) {
                    px.swap(0, 2);
                }
                return Ok(DecodedTexture {
                    width: w as u32,
                    height: h as u32,
                    rgba,
                });
            }
            other => return Err(Source2Error::UnsupportedFormat(format!("{other:?}"))),
        };
        ok.map_err(|e| Source2Error::Decode(format!("{e:?}")))?;

        // texture2ddecoder emits ARGB packed as u32 (0xAARRGGBB). Convert to RGBA8.
        let mut rgba = vec![0u8; w * h * 4];
        for (i, &argb) in out.iter().enumerate() {
            let a = (argb >> 24) & 0xff;
            let r = (argb >> 16) & 0xff;
            let g = (argb >> 8) & 0xff;
            let b = argb & 0xff;
            rgba[i * 4] = r as u8;
            rgba[i * 4 + 1] = g as u8;
            rgba[i * 4 + 2] = b as u8;
            rgba[i * 4 + 3] = a as u8;
        }
        Ok(DecodedTexture {
            width: w as u32,
            height: h as u32,
            rgba,
        })
    }
}

#[cfg(test)]
mod sheet_budget_tests {
    use super::*;

    #[test]
    fn rejects_nonfinite_sprite_timing_and_uvs() {
        let mut bytes = vec![0; 84];
        bytes[0..4].copy_from_slice(&8u32.to_le_bytes());
        bytes[4..8].copy_from_slice(&1u32.to_le_bytes());
        bytes[16..20].copy_from_slice(&24u32.to_le_bytes());
        bytes[20..24].copy_from_slice(&1u32.to_le_bytes());
        bytes[24..28].copy_from_slice(&f32::NAN.to_le_bytes());
        let texture = header(bytes.len());
        assert!(
            texture
                .sprite_sheet_sequences(&bytes)
                .unwrap_err()
                .to_string()
                .contains("timing")
        );
        bytes[24..28].copy_from_slice(&30f32.to_le_bytes());
        bytes[44..48].copy_from_slice(&8u32.to_le_bytes());
        bytes[48..52].copy_from_slice(&1u32.to_le_bytes());
        bytes[52..56].copy_from_slice(&f32::INFINITY.to_le_bytes());
        assert!(
            texture
                .sprite_sheet_sequences(&bytes)
                .unwrap_err()
                .to_string()
                .contains("UV")
        );
    }

    #[test]
    fn rejects_compressed_mip_count_before_reserving() {
        let mut bytes = vec![0; 12];
        bytes[0..4].copy_from_slice(&1u32.to_le_bytes());
        bytes[8..12].copy_from_slice(&u32::MAX.to_le_bytes());
        let mut texture = header(bytes.len());
        texture.extra[0].kind = EXTRA_COMPRESSED_MIP_SIZE;
        assert!(texture.compressed_mip_sizes(&bytes).is_none());
    }

    #[test]
    fn rejects_extra_table_count_before_allocation_and_short_headers() {
        let mut resource = Resource {
            data: vec![0; 40],
            blocks: vec![crate::resource::ResourceBlock {
                name: "DATA".into(),
                offset: 0,
                size: 40,
            }],
        };
        resource.data[36..40].copy_from_slice(&u32::MAX.to_le_bytes());
        assert!(
            VtexHeader::parse(&resource)
                .unwrap_err()
                .to_string()
                .contains("extra-data table")
        );
        resource.blocks[0].size = 20;
        assert!(VtexHeader::parse(&resource).is_err());
    }

    fn header(length: usize) -> VtexHeader {
        VtexHeader {
            version: 1,
            flags: 0,
            width: 1,
            height: 1,
            depth: 1,
            format: VtexFormat::Rgba8888,
            num_mip_levels: 1,
            extra: vec![ExtraData {
                kind: EXTRA_SHEET,
                offset: 0,
                size: length,
            }],
            data_offset: 0,
            block_offset: 0,
        }
    }

    #[test]
    fn rejects_unbounded_sheet_counts_before_reserving() {
        let mut bytes = vec![0; 40];
        bytes[0..4].copy_from_slice(&8u32.to_le_bytes());
        bytes[4..8].copy_from_slice(&u32::MAX.to_le_bytes());
        assert!(
            header(bytes.len())
                .sprite_sheet_sequences(&bytes)
                .unwrap_err()
                .to_string()
                .contains("sequence limit")
        );
        bytes[4..8].copy_from_slice(&1u32.to_le_bytes());
        bytes[20..24].copy_from_slice(&u32::MAX.to_le_bytes());
        assert!(
            header(bytes.len())
                .sprite_sheet_sequences(&bytes)
                .unwrap_err()
                .to_string()
                .contains("frame limit")
        );
    }
}

#[cfg(test)]
mod limit_size_tests {
    use super::*;

    const DATA_AT: usize = 28;

    /// A compiled texture whose mips, smallest first, are filled with their level.
    fn texture(
        format: VtexFormat,
        width: u16,
        height: u16,
        mips: u8,
        extra: &[(u32, &[u8])],
    ) -> Vec<u8> {
        let mut data = vec![0; DATA_AT + 40];
        data[4..6].copy_from_slice(&12u16.to_le_bytes());
        data[8..12].copy_from_slice(&8u32.to_le_bytes());
        data[12..16].copy_from_slice(&1u32.to_le_bytes());
        data[16..20].copy_from_slice(b"DATA");
        data[20..24].copy_from_slice(&8u32.to_le_bytes());
        data[DATA_AT..DATA_AT + 2].copy_from_slice(&1u16.to_le_bytes());
        data[DATA_AT + 20..DATA_AT + 22].copy_from_slice(&width.to_le_bytes());
        data[DATA_AT + 22..DATA_AT + 24].copy_from_slice(&height.to_le_bytes());
        data[DATA_AT + 24..DATA_AT + 26].copy_from_slice(&1u16.to_le_bytes());
        data[DATA_AT + 26] = format as u8;
        data[DATA_AT + 27] = mips;
        data[DATA_AT + 32..DATA_AT + 36].copy_from_slice(&8u32.to_le_bytes());
        data[DATA_AT + 36..DATA_AT + 40].copy_from_slice(&(extra.len() as u32).to_le_bytes());
        let table = data.len();
        data.resize(table + extra.len() * 12, 0);
        for (i, (kind, bytes)) in extra.iter().enumerate() {
            let entry = table + i * 12;
            let offset = (data.len() - entry - 4) as u32;
            data[entry..entry + 4].copy_from_slice(&kind.to_le_bytes());
            data[entry + 4..entry + 8].copy_from_slice(&offset.to_le_bytes());
            data[entry + 8..entry + 12].copy_from_slice(&(bytes.len() as u32).to_le_bytes());
            data.extend_from_slice(bytes);
        }
        let header = data.len() as u32;
        data[24..28].copy_from_slice(&(header - DATA_AT as u32).to_le_bytes());
        data[0..4].copy_from_slice(&header.to_le_bytes());
        for level in (0..mips).rev() {
            let size = format
                .mip_byte_size(
                    (width as u32 >> level).max(1),
                    (height as u32 >> level).max(1),
                )
                .unwrap();
            data.resize(data.len() + size, level);
        }
        data
    }

    fn original_size(width: u16, height: u16) -> Vec<u8> {
        [0, width, height]
            .iter()
            .flat_map(|v| v.to_le_bytes())
            .collect()
    }

    #[test]
    fn drops_the_largest_mips_and_keeps_the_rest_byte_for_byte() {
        let full = texture(VtexFormat::Bc7, 64, 32, 7, &[]);
        let limited = limit_texture_size(full.clone(), 16);

        let header = VtexHeader::parse(&Resource::parse(limited.clone()).unwrap()).unwrap();
        assert_eq!(
            (header.width, header.height, header.num_mip_levels),
            (16, 8, 5)
        );
        assert_eq!(limited.len(), texture(VtexFormat::Bc7, 16, 8, 5, &[]).len());
        let pixels = header.data_offset;
        assert_eq!(limited[pixels..], full[pixels..limited.len()]);
        assert_eq!(limited.last(), Some(&2));
    }

    #[test]
    fn keeps_one_mip_when_none_is_small_enough() {
        let limited = limit_texture_size(texture(VtexFormat::Ati1n, 64, 64, 2, &[]), 16);
        let header = VtexHeader::parse(&Resource::parse(limited).unwrap()).unwrap();
        assert_eq!((header.width, header.num_mip_levels), (32, 1));
    }

    /// Direct3D refuses a block-compressed texture whose top mip is not whole blocks.
    #[test]
    fn never_makes_a_top_mip_of_partial_blocks() {
        for (width, height, max_side, expected) in [
            (3060, 2520, 1024, (3060, 2520)),
            (1000, 1000, 256, (500, 500)),
            (4096, 16, 512, (1024, 4)),
        ] {
            let limited =
                limit_texture_size(texture(VtexFormat::Bc7, width, height, 6, &[]), max_side);
            let header = VtexHeader::parse(&Resource::parse(limited).unwrap()).unwrap();
            assert_eq!((header.width, header.height), expected);
        }
        let plain = limit_texture_size(texture(VtexFormat::Rgba8888, 1000, 1000, 6, &[]), 256);
        let header = VtexHeader::parse(&Resource::parse(plain).unwrap()).unwrap();
        assert_eq!((header.width, header.height), (250, 250));
    }

    #[test]
    fn leaves_alone_what_it_cannot_cut_safely() {
        let mut huge = texture(VtexFormat::Rgba8888, 1, 1, 1, &[]);
        huge[DATA_AT + 20..DATA_AT + 24].fill(0xff);
        let mut overlapping = texture(VtexFormat::Bc7, 64, 64, 7, &[(EXTRA_SHEET, &[])]);
        overlapping[DATA_AT + 48..DATA_AT + 52].copy_from_slice(&5000u32.to_le_bytes());
        let mut trailing = texture(VtexFormat::Bc7, 64, 64, 7, &[]);
        trailing.push(0);
        let mut cube = texture(VtexFormat::Bc7, 64, 64, 7, &[]);
        cube[DATA_AT + 24] = 6;
        for (name, data) in [
            ("small enough", texture(VtexFormat::Bc7, 16, 16, 5, &[])),
            ("bytes after the mips", trailing),
            ("several faces", cube),
            (
                "compressed mips",
                texture(
                    VtexFormat::Bc7,
                    64,
                    64,
                    7,
                    &[(EXTRA_COMPRESSED_MIP_SIZE, &[0; 12])],
                ),
            ),
            (
                "a picture inside a larger canvas",
                texture(
                    VtexFormat::Bc7,
                    64,
                    64,
                    7,
                    &[(EXTRA_METADATA, &original_size(64, 36))],
                ),
            ),
            ("not a texture", b"not a texture".to_vec()),
            ("empty", Vec::new()),
            ("a size its bytes cannot hold", huge),
            ("extra data running into the mips", overlapping),
        ] {
            assert_eq!(limit_texture_size(data.clone(), 16), data, "{name}");
        }
    }

    #[test]
    fn cuts_a_texture_that_records_no_smaller_picture() {
        for size in [(0, 0), (1, 1), (64, 64), (128, 128)] {
            let extra = original_size(size.0, size.1);
            let full = texture(VtexFormat::Bc7, 64, 64, 7, &[(EXTRA_METADATA, &extra)]);
            assert!(
                limit_texture_size(full.clone(), 16).len() < full.len(),
                "{size:?}"
            );
        }
    }
}
