use base64::Engine;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

#[cfg(target_os = "macos")]
mod macos_pdf {
    use std::ffi::{c_char, c_void, CString};
    use std::ptr;

    #[repr(C)]
    #[derive(Copy, Clone)]
    struct CGPoint {
        x: f64,
        y: f64,
    }

    #[repr(C)]
    #[derive(Copy, Clone)]
    struct CGSize {
        width: f64,
        height: f64,
    }

    #[repr(C)]
    #[derive(Copy, Clone)]
    struct CGRect {
        origin: CGPoint,
        size: CGSize,
    }

    const K_CF_STRING_ENCODING_UTF8: u32 = 0x0800_0100;
    const K_CG_PDF_MEDIA_BOX: i32 = 0;
    const K_CG_PDF_CROP_BOX: i32 = 1;
    const K_CG_IMAGE_ALPHA_PREMULTIPLIED_LAST: u32 = 1;

    #[link(name = "CoreFoundation", kind = "framework")]
    extern "C" {
        fn CFDataCreate(alloc: *const c_void, bytes: *const u8, length: isize) -> *const c_void;
        fn CFDataCreateMutable(alloc: *const c_void, capacity: isize) -> *mut c_void;
        fn CFDataGetBytePtr(data: *const c_void) -> *const u8;
        fn CFDataGetLength(data: *const c_void) -> isize;
        fn CFStringCreateWithCString(
            alloc: *const c_void,
            c_str: *const c_char,
            encoding: u32,
        ) -> *const c_void;
        fn CFRelease(cf: *const c_void);
    }

    #[link(name = "CoreGraphics", kind = "framework")]
    extern "C" {
        fn CGDataProviderCreateWithCFData(data: *const c_void) -> *const c_void;
        fn CGDataProviderRelease(provider: *const c_void);
        fn CGPDFDocumentCreateWithProvider(provider: *const c_void) -> *const c_void;
        fn CGPDFDocumentGetNumberOfPages(doc: *const c_void) -> usize;
        fn CGPDFDocumentGetPage(doc: *const c_void, page_number: usize) -> *const c_void;
        fn CGPDFDocumentRelease(doc: *const c_void);
        fn CGPDFPageGetBoxRect(page: *const c_void, box_kind: i32) -> CGRect;
        fn CGPDFPageGetDictionary(page: *const c_void) -> *const c_void;
        fn CGPDFDictionaryGetDictionary(dict: *const c_void, key: *const c_char, value: *mut *const c_void) -> bool;
        fn CGPDFDictionaryGetNumber(dict: *const c_void, key: *const c_char, value: *mut f64) -> bool;
        fn CGPDFContentStreamCreateWithPage(page: *const c_void) -> *const c_void;
        fn CGPDFContentStreamRelease(cs: *const c_void);
        fn CGPDFOperatorTableCreate() -> *mut c_void;
        fn CGPDFOperatorTableRelease(table: *mut c_void);
        fn CGPDFOperatorTableSetCallback(
            table: *mut c_void,
            name: *const c_char,
            callback: extern "C" fn(*mut c_void, *mut c_void),
        );
        fn CGPDFScannerCreate(
            cs: *const c_void,
            table: *const c_void,
            info: *mut c_void,
        ) -> *mut c_void;
        fn CGPDFScannerScan(scanner: *mut c_void) -> bool;
        fn CGPDFScannerRelease(scanner: *mut c_void);
        fn CGPDFScannerPopNumber(scanner: *mut c_void, value: *mut f64) -> bool;
        fn CGPDFScannerPopName(scanner: *mut c_void, value: *mut *const c_char) -> bool;
        fn CGPDFScannerGetContentStream(scanner: *mut c_void) -> *const c_void;
        fn CGPDFContentStreamGetResource(
            cs: *const c_void,
            category: *const c_char,
            name: *const c_char,
        ) -> *const c_void;
        fn CGPDFObjectGetValue(obj: *const c_void, obj_type: i32, value: *mut *const c_void) -> bool;
        fn CGColorSpaceCreateDeviceRGB() -> *const c_void;
        fn CGColorSpaceRelease(space: *const c_void);
        fn CGBitmapContextCreate(
            data: *mut c_void,
            width: usize,
            height: usize,
            bits_per_component: usize,
            bytes_per_row: usize,
            space: *const c_void,
            bitmap_info: u32,
        ) -> *mut c_void;
        fn CGContextClearRect(ctx: *mut c_void, rect: CGRect);
        fn CGContextScaleCTM(ctx: *mut c_void, sx: f64, sy: f64);
        fn CGContextTranslateCTM(ctx: *mut c_void, tx: f64, ty: f64);
        fn CGContextDrawPDFPage(ctx: *mut c_void, page: *const c_void);
        fn CGBitmapContextCreateImage(ctx: *mut c_void) -> *const c_void;
        fn CGContextRelease(ctx: *mut c_void);
        fn CGImageRelease(image: *const c_void);
    }

    #[link(name = "ImageIO", kind = "framework")]
    extern "C" {
        fn CGImageDestinationCreateWithData(
            data: *mut c_void,
            type_str: *const c_void,
            count: usize,
            options: *const c_void,
        ) -> *mut c_void;
        fn CGImageDestinationAddImage(
            dest: *mut c_void,
            image: *const c_void,
            properties: *const c_void,
        );
        fn CGImageDestinationFinalize(dest: *mut c_void) -> bool;
    }

    pub fn render_pdf_to_png(bytes: &[u8], max_dim: f64) -> Result<Vec<u8>, String> {
        unsafe {
            let cf_data = CFDataCreate(ptr::null(), bytes.as_ptr(), bytes.len() as isize);
            if cf_data.is_null() {
                return Err("PDF 데이터 버퍼 생성에 실패했습니다.".to_string());
            }
            let provider = CGDataProviderCreateWithCFData(cf_data);
            CFRelease(cf_data);
            if provider.is_null() {
                return Err("PDF 데이터 공급자 생성에 실패했습니다.".to_string());
            }
            let doc = CGPDFDocumentCreateWithProvider(provider);
            CGDataProviderRelease(provider);
            if doc.is_null() {
                return Err("PDF 호환 .ai/.eps 문서를 열 수 없습니다.".to_string());
            }

            let pages = CGPDFDocumentGetNumberOfPages(doc);
            if pages == 0 {
                CGPDFDocumentRelease(doc);
                return Err("문서에 표시할 페이지가 없습니다.".to_string());
            }
            let page = CGPDFDocumentGetPage(doc, 1);
            if page.is_null() {
                CGPDFDocumentRelease(doc);
                return Err("문서의 첫 페이지를 읽을 수 없습니다.".to_string());
            }

            let crop = CGPDFPageGetBoxRect(page, K_CG_PDF_CROP_BOX);
            let rect = if crop.size.width > 1.0 && crop.size.height > 1.0 {
                crop
            } else {
                CGPDFPageGetBoxRect(page, K_CG_PDF_MEDIA_BOX)
            };
            if rect.size.width <= 0.0 || rect.size.height <= 0.0 {
                CGPDFDocumentRelease(doc);
                return Err("문서 크기 정보를 확인할 수 없습니다.".to_string());
            }

            let scale = (max_dim / rect.size.width.max(1.0))
                .min(max_dim / rect.size.height.max(1.0))
                .clamp(0.1, 16.0);
            let w = (rect.size.width * scale).round().max(1.0) as usize;
            let h = (rect.size.height * scale).round().max(1.0) as usize;

            let cs = CGColorSpaceCreateDeviceRGB();
            let ctx = CGBitmapContextCreate(
                ptr::null_mut(),
                w,
                h,
                8,
                0,
                cs,
                K_CG_IMAGE_ALPHA_PREMULTIPLIED_LAST,
            );
            CGColorSpaceRelease(cs);
            if ctx.is_null() {
                CGPDFDocumentRelease(doc);
                return Err("이미지 렌더링 컨텍스트 생성에 실패했습니다.".to_string());
            }

            CGContextClearRect(
                ctx,
                CGRect {
                    origin: CGPoint { x: 0.0, y: 0.0 },
                    size: CGSize {
                        width: w as f64,
                        height: h as f64,
                    },
                },
            );
            CGContextScaleCTM(ctx, scale, scale);
            CGContextTranslateCTM(ctx, -rect.origin.x, -rect.origin.y);
            CGContextDrawPDFPage(ctx, page);
            let cg_img = CGBitmapContextCreateImage(ctx);
            CGContextRelease(ctx);
            CGPDFDocumentRelease(doc);
            if cg_img.is_null() {
                return Err("렌더링된 이미지 추출에 실패했습니다.".to_string());
            }

            let out_data = CFDataCreateMutable(ptr::null(), 0);
            let png_uti = CString::new("public.png").unwrap();
            let cf_type =
                CFStringCreateWithCString(ptr::null(), png_uti.as_ptr(), K_CF_STRING_ENCODING_UTF8);
            let dest = CGImageDestinationCreateWithData(out_data, cf_type, 1, ptr::null());
            CFRelease(cf_type);
            if dest.is_null() {
                CFRelease(out_data);
                CGImageRelease(cg_img);
                return Err("PNG 인코더 생성에 실패했습니다.".to_string());
            }

            CGImageDestinationAddImage(dest, cg_img, ptr::null());
            let ok = CGImageDestinationFinalize(dest);
            CFRelease(dest);
            CGImageRelease(cg_img);
            if !ok {
                CFRelease(out_data);
                return Err("PNG 인코딩에 실패했습니다.".to_string());
            }

            let ptr_bytes = CFDataGetBytePtr(out_data);
            let len = CFDataGetLength(out_data) as usize;
            let result = std::slice::from_raw_parts(ptr_bytes, len).to_vec();
            CFRelease(out_data);
            Ok(result)
        }
    }

    // --- Lightweight PDF -> editable SVG vector path extractor via CGPDFScanner ---
    #[derive(Clone)]
    struct GState {
        // Affine [a, b, c, d, e, f]
        ctm: [f64; 6],
        fill: [u8; 3],
        stroke: [u8; 3],
        fill_alpha: f64,
        stroke_alpha: f64,
        stroke_width: f64,
        fill_cs_comps: usize,
        stroke_cs_comps: usize,
    }

    impl Default for GState {
        fn default() -> Self {
            Self {
                ctm: [1.0, 0.0, 0.0, 1.0, 0.0, 0.0],
                fill: [0, 0, 0],
                stroke: [0, 0, 0],
                fill_alpha: 1.0,
                stroke_alpha: 1.0,
                stroke_width: 1.0,
                fill_cs_comps: 3,
                stroke_cs_comps: 3,
            }
        }
    }

    struct PdfSvgState {
        page_x: f64,
        page_y: f64,
        page_w: f64,
        page_h: f64,
        gs: GState,
        stack: Vec<GState>,
        path: Vec<String>,
        cur_pt: (f64, f64),
        start_pt: (f64, f64),
        has_cur: bool,
        elements: Vec<String>,
        has_complex: bool,
    }

    impl PdfSvgState {
        fn tx(&self, x: f64, y: f64) -> (f64, f64) {
            let [a, b, c, d, e, f] = self.gs.ctm;
            let px = a * x + c * y + e;
            let py = b * x + d * y + f;
            (px - self.page_x, self.page_h - (py - self.page_y))
        }

        fn rgb_hex(c: [u8; 3]) -> String {
            format!("#{:02x}{:02x}{:02x}", c[0], c[1], c[2])
        }

        fn cmyk_to_rgb(c: f64, m: f64, y: f64, k: f64) -> [u8; 3] {
            let r = ((1.0 - c.clamp(0.0, 1.0)) * (1.0 - k.clamp(0.0, 1.0)) * 255.0).round() as u8;
            let g = ((1.0 - m.clamp(0.0, 1.0)) * (1.0 - k.clamp(0.0, 1.0)) * 255.0).round() as u8;
            let b = ((1.0 - y.clamp(0.0, 1.0)) * (1.0 - k.clamp(0.0, 1.0)) * 255.0).round() as u8;
            [r, g, b]
        }

        fn flush_path(&mut self, do_fill: bool, evenodd: bool, do_stroke: bool, close: bool) {
            if self.path.is_empty() {
                return;
            }
            if close {
                self.path.push("Z".to_string());
            }
            let d = self.path.join(" ");
            self.path.clear();
            self.has_cur = false;
            if !do_fill && !do_stroke {
                return;
            }
            let mut attrs = vec![format!("d=\"{}\"", d)];
            if do_fill {
                attrs.push(format!("fill=\"{}\"", Self::rgb_hex(self.gs.fill)));
                if self.gs.fill_alpha < 0.999 {
                    attrs.push(format!("fill-opacity=\"{:.3}\"", self.gs.fill_alpha));
                }
                if evenodd {
                    attrs.push("fill-rule=\"evenodd\"".to_string());
                }
            } else {
                attrs.push("fill=\"none\"".to_string());
            }
            if do_stroke {
                let scale = (self.gs.ctm[0].hypot(self.gs.ctm[1]) + self.gs.ctm[2].hypot(self.gs.ctm[3])) * 0.5;
                let sw = (self.gs.stroke_width * scale.max(0.01)).max(0.1);
                attrs.push(format!("stroke=\"{}\"", Self::rgb_hex(self.gs.stroke)));
                attrs.push(format!("stroke-width=\"{:.2}\"", sw));
                if self.gs.stroke_alpha < 0.999 {
                    attrs.push(format!("stroke-opacity=\"{:.3}\"", self.gs.stroke_alpha));
                }
                attrs.push("stroke-linecap=\"round\" stroke-linejoin=\"round\"".to_string());
            }
            self.elements.push(format!("<path {} />", attrs.join(" ")));
        }
    }

    unsafe fn pop_num(scanner: *mut c_void) -> Option<f64> {
        let mut v = 0.0_f64;
        if CGPDFScannerPopNumber(scanner, &mut v) { Some(v) } else { None }
    }

    unsafe fn state_mut<'a>(info: *mut c_void) -> &'a mut PdfSvgState {
        &mut *(info as *mut PdfSvgState)
    }

    extern "C" fn op_q(_sc: *mut c_void, info: *mut c_void) {
        let st = unsafe { state_mut(info) };
        st.stack.push(st.gs.clone());
    }
    extern "C" fn op_cap_q(_sc: *mut c_void, info: *mut c_void) {
        let st = unsafe { state_mut(info) };
        if let Some(prev) = st.stack.pop() {
            st.gs = prev;
        }
    }
    extern "C" fn op_cm(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            let (Some(f), Some(e), Some(d), Some(c), Some(b), Some(a)) =
                (pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc))
            else {
                return;
            };
            let st = state_mut(info);
            let m = st.gs.ctm;
            st.gs.ctm = [
                a * m[0] + b * m[2],
                a * m[1] + b * m[3],
                c * m[0] + d * m[2],
                c * m[1] + d * m[3],
                e * m[0] + f * m[2] + m[4],
                e * m[1] + f * m[3] + m[5],
            ];
        }
    }
    extern "C" fn op_w(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let Some(w) = pop_num(sc) {
                state_mut(info).gs.stroke_width = w;
            }
        }
    }
    extern "C" fn op_rg(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(b), Some(g), Some(r)) = (pop_num(sc), pop_num(sc), pop_num(sc)) {
                state_mut(info).gs.fill = [
                    (r.clamp(0.0, 1.0) * 255.0).round() as u8,
                    (g.clamp(0.0, 1.0) * 255.0).round() as u8,
                    (b.clamp(0.0, 1.0) * 255.0).round() as u8,
                ];
            }
        }
    }
    extern "C" fn op_cap_rg(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(b), Some(g), Some(r)) = (pop_num(sc), pop_num(sc), pop_num(sc)) {
                state_mut(info).gs.stroke = [
                    (r.clamp(0.0, 1.0) * 255.0).round() as u8,
                    (g.clamp(0.0, 1.0) * 255.0).round() as u8,
                    (b.clamp(0.0, 1.0) * 255.0).round() as u8,
                ];
            }
        }
    }
    extern "C" fn op_g(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let Some(v) = pop_num(sc) {
                let u = (v.clamp(0.0, 1.0) * 255.0).round() as u8;
                state_mut(info).gs.fill = [u, u, u];
            }
        }
    }
    extern "C" fn op_cap_g(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let Some(v) = pop_num(sc) {
                let u = (v.clamp(0.0, 1.0) * 255.0).round() as u8;
                state_mut(info).gs.stroke = [u, u, u];
            }
        }
    }
    extern "C" fn op_k(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(k), Some(y), Some(m), Some(c)) = (pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc)) {
                state_mut(info).gs.fill = PdfSvgState::cmyk_to_rgb(c, m, y, k);
            }
        }
    }
    extern "C" fn op_cap_k(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(k), Some(y), Some(m), Some(c)) = (pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc)) {
                state_mut(info).gs.stroke = PdfSvgState::cmyk_to_rgb(c, m, y, k);
            }
        }
    }
    extern "C" fn op_cs(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            let mut name_ptr: *const c_char = ptr::null();
            if CGPDFScannerPopName(sc, &mut name_ptr) && !name_ptr.is_null() {
                let name = std::ffi::CStr::from_ptr(name_ptr).to_string_lossy();
                let st = state_mut(info);
                st.gs.fill_cs_comps = match name.as_ref() {
                    "DeviceGray" | "CalGray" => 1,
                    "DeviceCMYK" => 4,
                    _ => 3,
                };
            }
        }
    }
    extern "C" fn op_cap_cs(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            let mut name_ptr: *const c_char = ptr::null();
            if CGPDFScannerPopName(sc, &mut name_ptr) && !name_ptr.is_null() {
                let name = std::ffi::CStr::from_ptr(name_ptr).to_string_lossy();
                let st = state_mut(info);
                st.gs.stroke_cs_comps = match name.as_ref() {
                    "DeviceGray" | "CalGray" => 1,
                    "DeviceCMYK" => 4,
                    _ => 3,
                };
            }
        }
    }
    extern "C" fn op_scn(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            let mut nums = Vec::new();
            while let Some(v) = pop_num(sc) {
                nums.push(v);
                if nums.len() >= 4 {
                    break;
                }
            }
            nums.reverse();
            let st = state_mut(info);
            st.gs.fill = match nums.len() {
                1 => {
                    let u = (nums[0].clamp(0.0, 1.0) * 255.0).round() as u8;
                    [u, u, u]
                }
                3 => [
                    (nums[0].clamp(0.0, 1.0) * 255.0).round() as u8,
                    (nums[1].clamp(0.0, 1.0) * 255.0).round() as u8,
                    (nums[2].clamp(0.0, 1.0) * 255.0).round() as u8,
                ],
                4 => PdfSvgState::cmyk_to_rgb(nums[0], nums[1], nums[2], nums[3]),
                _ => st.gs.fill,
            };
        }
    }
    extern "C" fn op_cap_scn(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            let mut nums = Vec::new();
            while let Some(v) = pop_num(sc) {
                nums.push(v);
                if nums.len() >= 4 {
                    break;
                }
            }
            nums.reverse();
            let st = state_mut(info);
            st.gs.stroke = match nums.len() {
                1 => {
                    let u = (nums[0].clamp(0.0, 1.0) * 255.0).round() as u8;
                    [u, u, u]
                }
                3 => [
                    (nums[0].clamp(0.0, 1.0) * 255.0).round() as u8,
                    (nums[1].clamp(0.0, 1.0) * 255.0).round() as u8,
                    (nums[2].clamp(0.0, 1.0) * 255.0).round() as u8,
                ],
                4 => PdfSvgState::cmyk_to_rgb(nums[0], nums[1], nums[2], nums[3]),
                _ => st.gs.stroke,
            };
        }
    }
    extern "C" fn op_gs(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            let mut name_ptr: *const c_char = ptr::null();
            if !CGPDFScannerPopName(sc, &mut name_ptr) || name_ptr.is_null() {
                return;
            }
            let cs = CGPDFScannerGetContentStream(sc);
            let cat = CString::new("ExtGState").unwrap();
            let obj = CGPDFContentStreamGetResource(cs, cat.as_ptr(), name_ptr);
            if obj.is_null() {
                return;
            }
            let mut dict: *const c_void = ptr::null();
            // kCGPDFObjectTypeDictionary = 7
            if CGPDFObjectGetValue(obj, 7, &mut dict) && !dict.is_null() {
                let st = state_mut(info);
                let mut ca = 1.0_f64;
                let k_ca = CString::new("ca").unwrap();
                if CGPDFDictionaryGetNumber(dict, k_ca.as_ptr(), &mut ca) {
                    st.gs.fill_alpha = ca.clamp(0.0, 1.0);
                }
                let mut cap_ca = 1.0_f64;
                let k_cap_ca = CString::new("CA").unwrap();
                if CGPDFDictionaryGetNumber(dict, k_cap_ca.as_ptr(), &mut cap_ca) {
                    st.gs.stroke_alpha = cap_ca.clamp(0.0, 1.0);
                }
            }
        }
    }
    extern "C" fn op_m(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(y), Some(x)) = (pop_num(sc), pop_num(sc)) {
                let st = state_mut(info);
                let (sx, sy) = st.tx(x, y);
                st.path.push(format!("M {:.2} {:.2}", sx, sy));
                st.cur_pt = (x, y);
                st.start_pt = (x, y);
                st.has_cur = true;
            }
        }
    }
    extern "C" fn op_l(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(y), Some(x)) = (pop_num(sc), pop_num(sc)) {
                let st = state_mut(info);
                let (sx, sy) = st.tx(x, y);
                st.path.push(format!("L {:.2} {:.2}", sx, sy));
                st.cur_pt = (x, y);
                st.has_cur = true;
            }
        }
    }
    extern "C" fn op_c(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(y3), Some(x3), Some(y2), Some(x2), Some(y1), Some(x1)) =
                (pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc))
            {
                let st = state_mut(info);
                let (s1x, s1y) = st.tx(x1, y1);
                let (s2x, s2y) = st.tx(x2, y2);
                let (s3x, s3y) = st.tx(x3, y3);
                st.path.push(format!("C {:.2} {:.2} {:.2} {:.2} {:.2} {:.2}", s1x, s1y, s2x, s2y, s3x, s3y));
                st.cur_pt = (x3, y3);
                st.has_cur = true;
            }
        }
    }
    extern "C" fn op_v(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(y3), Some(x3), Some(y2), Some(x2)) = (pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc)) {
                let st = state_mut(info);
                let (cx, cy) = st.cur_pt;
                let (s1x, s1y) = st.tx(cx, cy);
                let (s2x, s2y) = st.tx(x2, y2);
                let (s3x, s3y) = st.tx(x3, y3);
                st.path.push(format!("C {:.2} {:.2} {:.2} {:.2} {:.2} {:.2}", s1x, s1y, s2x, s2y, s3x, s3y));
                st.cur_pt = (x3, y3);
            }
        }
    }
    extern "C" fn op_y(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(y3), Some(x3), Some(y1), Some(x1)) = (pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc)) {
                let st = state_mut(info);
                let (s1x, s1y) = st.tx(x1, y1);
                let (s3x, s3y) = st.tx(x3, y3);
                st.path.push(format!("C {:.2} {:.2} {:.2} {:.2} {:.2} {:.2}", s1x, s1y, s3x, s3y, s3x, s3y));
                st.cur_pt = (x3, y3);
            }
        }
    }
    extern "C" fn op_h(_sc: *mut c_void, info: *mut c_void) {
        let st = unsafe { state_mut(info) };
        st.path.push("Z".to_string());
        st.cur_pt = st.start_pt;
    }
    extern "C" fn op_re(sc: *mut c_void, info: *mut c_void) {
        unsafe {
            if let (Some(h), Some(w), Some(y), Some(x)) = (pop_num(sc), pop_num(sc), pop_num(sc), pop_num(sc)) {
                let st = state_mut(info);
                let (p0x, p0y) = st.tx(x, y);
                let (p1x, p1y) = st.tx(x + w, y);
                let (p2x, p2y) = st.tx(x + w, y + h);
                let (p3x, p3y) = st.tx(x, y + h);
                st.path.push(format!(
                    "M {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} L {:.2} {:.2} Z",
                    p0x, p0y, p1x, p1y, p2x, p2y, p3x, p3y
                ));
            }
        }
    }
    extern "C" fn op_f(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).flush_path(true, false, false, false); }
    }
    extern "C" fn op_f_star(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).flush_path(true, true, false, false); }
    }
    extern "C" fn op_s_upper(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).flush_path(false, false, true, false); }
    }
    extern "C" fn op_s_lower(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).flush_path(false, false, true, true); }
    }
    extern "C" fn op_b_upper(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).flush_path(true, false, true, false); }
    }
    extern "C" fn op_b_star(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).flush_path(true, true, true, false); }
    }
    extern "C" fn op_b_lower(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).flush_path(true, false, true, true); }
    }
    extern "C" fn op_b_lower_star(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).flush_path(true, true, true, true); }
    }
    extern "C" fn op_n(_sc: *mut c_void, info: *mut c_void) {
        let st = unsafe { state_mut(info) };
        st.path.clear();
        st.has_cur = false;
    }
    extern "C" fn op_complex(_sc: *mut c_void, info: *mut c_void) {
        unsafe { state_mut(info).has_complex = true; }
    }

    pub fn extract_pdf_to_svg(bytes: &[u8]) -> Option<String> {
        unsafe {
            let cf_data = CFDataCreate(ptr::null(), bytes.as_ptr(), bytes.len() as isize);
            if cf_data.is_null() {
                return None;
            }
            let provider = CGDataProviderCreateWithCFData(cf_data);
            CFRelease(cf_data);
            if provider.is_null() {
                return None;
            }
            let doc = CGPDFDocumentCreateWithProvider(provider);
            CGDataProviderRelease(provider);
            if doc.is_null() {
                return None;
            }
            if CGPDFDocumentGetNumberOfPages(doc) == 0 {
                CGPDFDocumentRelease(doc);
                return None;
            }
            let page = CGPDFDocumentGetPage(doc, 1);
            if page.is_null() {
                CGPDFDocumentRelease(doc);
                return None;
            }
            let crop = CGPDFPageGetBoxRect(page, K_CG_PDF_CROP_BOX);
            let rect = if crop.size.width > 1.0 && crop.size.height > 1.0 {
                crop
            } else {
                CGPDFPageGetBoxRect(page, K_CG_PDF_MEDIA_BOX)
            };
            if rect.size.width <= 0.0 || rect.size.height <= 0.0 {
                CGPDFDocumentRelease(doc);
                return None;
            }

            let mut state = PdfSvgState {
                page_x: rect.origin.x,
                page_y: rect.origin.y,
                page_w: rect.size.width,
                page_h: rect.size.height,
                gs: GState::default(),
                stack: Vec::new(),
                path: Vec::new(),
                cur_pt: (0.0, 0.0),
                start_pt: (0.0, 0.0),
                has_cur: false,
                elements: Vec::new(),
                has_complex: false,
            };

            let table = CGPDFOperatorTableCreate();
            let reg = |name: &str, cb: extern "C" fn(*mut c_void, *mut c_void)| {
                let c = CString::new(name).unwrap();
                CGPDFOperatorTableSetCallback(table, c.as_ptr(), cb);
            };
            reg("q", op_q);
            reg("Q", op_cap_q);
            reg("cm", op_cm);
            reg("w", op_w);
            reg("rg", op_rg);
            reg("RG", op_cap_rg);
            reg("g", op_g);
            reg("G", op_cap_g);
            reg("k", op_k);
            reg("K", op_cap_k);
            reg("cs", op_cs);
            reg("CS", op_cap_cs);
            reg("sc", op_scn);
            reg("scn", op_scn);
            reg("SC", op_cap_scn);
            reg("SCN", op_cap_scn);
            reg("gs", op_gs);
            reg("m", op_m);
            reg("l", op_l);
            reg("c", op_c);
            reg("v", op_v);
            reg("y", op_y);
            reg("h", op_h);
            reg("re", op_re);
            reg("f", op_f);
            reg("F", op_f);
            reg("f*", op_f_star);
            reg("S", op_s_upper);
            reg("s", op_s_lower);
            reg("B", op_b_upper);
            reg("B*", op_b_star);
            reg("b", op_b_lower);
            reg("b*", op_b_lower_star);
            reg("n", op_n);
            // Fall back to raster PNG if shading, inline image, XObject, or non-outlined text exists
            reg("sh", op_complex);
            reg("BI", op_complex);
            reg("Do", op_complex);
            reg("BT", op_complex);

            let stream = CGPDFContentStreamCreateWithPage(page);
            let scanner = CGPDFScannerCreate(stream, table, (&mut state as *mut PdfSvgState).cast());
            let _ = CGPDFScannerScan(scanner);
            CGPDFScannerRelease(scanner);
            CGPDFContentStreamRelease(stream);
            CGPDFOperatorTableRelease(table);
            CGPDFDocumentRelease(doc);

            if state.has_complex || state.elements.is_empty() {
                return None;
            }
            let _ = CGPDFPageGetDictionary;
            let _ = CGPDFDictionaryGetDictionary;
            let svg = format!(
                "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {:.2} {:.2}\" width=\"{:.2}\" height=\"{:.2}\" preserveAspectRatio=\"xMidYMid meet\">\n  {}\n</svg>",
                state.page_w,
                state.page_h,
                state.page_w,
                state.page_h,
                state.elements.join("\n  ")
            );
            Some(svg)
        }
    }
}

fn has_pdf_header(bytes: &[u8]) -> bool {
    let head = &bytes[..bytes.len().min(1024)];
    head.windows(5).any(|w| w == b"%PDF-")
}

fn find_cli_tool(names: &[&str]) -> Option<String> {
    let mut dirs: Vec<PathBuf> = Vec::new();
    for sys in ["/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin"] {
        dirs.push(PathBuf::from(sys));
    }
    if let Ok(path_env) = std::env::var("PATH") {
        let sep = if cfg!(windows) { ';' } else { ':' };
        for p in path_env.split(sep) {
            if !p.is_empty() {
                dirs.push(PathBuf::from(p));
            }
        }
    }
    for name in names {
        for d in &dirs {
            let cand = d.join(name);
            if cand.is_file() {
                return Some(cand.to_string_lossy().to_string());
            }
        }
    }
    None
}

fn convert_vector_to_png_bytes(
    ext: &str,
    bytes: &[u8],
    orig_path: Option<&Path>,
) -> Result<Vec<u8>, String> {
    // 1) Native zero-dependency PDF/AI rendering on macOS via CoreGraphics
    #[cfg(target_os = "macos")]
    {
        if has_pdf_header(bytes) {
            if let Ok(png) = macos_pdf::render_pdf_to_png(bytes, 2048.0) {
                return Ok(png);
            }
        }
    }

    // Prepare temp files for CLI-based conversion
    let tmp_dir = std::env::temp_dir().join(format!("artmaru_vec_{}", uuid::Uuid::new_v4()));
    fs::create_dir_all(&tmp_dir).map_err(|e| e.to_string())?;
    let input_path = match orig_path {
        Some(p) => p.to_path_buf(),
        None => {
            let p = tmp_dir.join(format!("input.{}", ext));
            fs::write(&p, bytes).map_err(|e| {
                let _ = fs::remove_dir_all(&tmp_dir);
                e.to_string()
            })?;
            p
        }
    };
    let out_png = tmp_dir.join("output.png");

    // 2) Ghostscript (handles EPS and AI with transparency)
    let gs_names = if cfg!(windows) {
        &["gswin64c.exe", "gswin32c.exe", "gs.exe"][..]
    } else {
        &["gs"][..]
    };
    if let Some(gs) = find_cli_tool(gs_names) {
        let mut cmd = Command::new(gs);
        cmd.args([
            "-dSAFER",
            "-dBATCH",
            "-dNOPAUSE",
            "-dEPSCrop",
            "-sDEVICE=pngalpha",
            "-r216",
            "-dTextAlphaBits=4",
            "-dGraphicsAlphaBits=4",
            &format!("-sOutputFile={}", out_png.to_string_lossy()),
        ])
        .arg(&input_path);
        if let Ok(status) = cmd.status() {
            if status.success() && out_png.is_file() {
                if let Ok(data) = fs::read(&out_png) {
                    let _ = fs::remove_dir_all(&tmp_dir);
                    return Ok(data);
                }
            }
        }
    }

    // 3) Inkscape
    if let Some(ink) = find_cli_tool(if cfg!(windows) { &["inkscape.exe"] } else { &["inkscape"] }) {
        let mut cmd = Command::new(ink);
        cmd.arg(&input_path)
            .args([
                "--export-type=png",
                &format!("--export-filename={}", out_png.to_string_lossy()),
                "--export-dpi=216",
            ]);
        if let Ok(status) = cmd.status() {
            if status.success() && out_png.is_file() {
                if let Ok(data) = fs::read(&out_png) {
                    let _ = fs::remove_dir_all(&tmp_dir);
                    return Ok(data);
                }
            }
        }
    }

    // 4) ImageMagick
    if let Some(im) = find_cli_tool(if cfg!(windows) { &["magick.exe"] } else { &["magick"] }) {
        let mut cmd = Command::new(im);
        cmd.args(["-background", "none", "-density", "216"])
            .arg(&input_path)
            .arg(&out_png);
        if let Ok(status) = cmd.status() {
            if status.success() && out_png.is_file() {
                if let Ok(data) = fs::read(&out_png) {
                    let _ = fs::remove_dir_all(&tmp_dir);
                    return Ok(data);
                }
            }
        }
    }

    // 5) macOS QuickLook thumbnail fallback (supports EPS on some macOS versions)
    #[cfg(target_os = "macos")]
    {
        if let Ok(status) = Command::new("/usr/bin/qlmanage")
            .args(["-t", "-s", "2048", "-o"])
            .arg(&tmp_dir)
            .arg(&input_path)
            .stdout(std::process::Stdio::null())
            .stderr(std::process::Stdio::null())
            .status()
        {
            if status.success() {
                if let Ok(entries) = fs::read_dir(&tmp_dir) {
                    for entry in entries.flatten() {
                        let p = entry.path();
                        if p.extension().and_then(|e| e.to_str()).map(|s| s.eq_ignore_ascii_case("png")).unwrap_or(false) {
                            if let Ok(data) = fs::read(&p) {
                                let _ = fs::remove_dir_all(&tmp_dir);
                                return Ok(data);
                            }
                        }
                    }
                }
            }
        }
    }

    let _ = fs::remove_dir_all(&tmp_dir);
    if ext == "eps" {
        Err("EPS 파일을 변환하지 못했습니다. Ghostscript(gs) 또는 Inkscape를 설치하거나 SVG/PDF 호환 AI 파일로 저장해 불러와 주세요.".to_string())
    } else {
        Err("AI 파일을 읽지 못했습니다. Illustrator에서 'PDF 호환 파일 만들기' 옵션을 켜서 저장하거나 SVG로 내보내 불러와 주세요.".to_string())
    }
}

fn convert_vector_to_data_url(
    ext: &str,
    bytes: &[u8],
    orig_path: Option<&Path>,
) -> Result<String, String> {
    // 1) Try converting AI/EPS -> editable SVG first (CLI tools, then native macOS PDF path extractor)
    let tmp_dir = std::env::temp_dir().join(format!("artmaru_svg_{}", uuid::Uuid::new_v4()));
    let _ = fs::create_dir_all(&tmp_dir);
    let tmp_in = match orig_path {
        Some(p) => p.to_path_buf(),
        None => {
            let p = tmp_dir.join(format!("input.{}", ext));
            let _ = fs::write(&p, bytes);
            p
        }
    };
    let out_svg = tmp_dir.join("output.svg");

    if let Some(ink) = find_cli_tool(if cfg!(windows) { &["inkscape.exe"] } else { &["inkscape"] }) {
        if let Ok(status) = Command::new(ink)
            .arg(&tmp_in)
            .args(["--export-type=svg", "--export-plain-svg", &format!("--export-filename={}", out_svg.to_string_lossy())])
            .status()
        {
            if status.success() && out_svg.is_file() {
                if let Ok(svg_bytes) = fs::read(&out_svg) {
                    let _ = fs::remove_dir_all(&tmp_dir);
                    return Ok(format!("data:image/svg+xml;base64,{}", base64::engine::general_purpose::STANDARD.encode(&svg_bytes)));
                }
            }
        }
    }
    if let Some(p2s) = find_cli_tool(if cfg!(windows) { &["pdf2svg.exe"] } else { &["pdf2svg"] }) {
        if has_pdf_header(bytes) {
            if let Ok(status) = Command::new(p2s).arg(&tmp_in).arg(&out_svg).arg("1").status() {
                if status.success() && out_svg.is_file() {
                    if let Ok(svg_bytes) = fs::read(&out_svg) {
                        let _ = fs::remove_dir_all(&tmp_dir);
                        return Ok(format!("data:image/svg+xml;base64,{}", base64::engine::general_purpose::STANDARD.encode(&svg_bytes)));
                    }
                }
            }
        }
    }
    if let Some(pc) = find_cli_tool(if cfg!(windows) { &["pdftocairo.exe"] } else { &["pdftocairo"] }) {
        if has_pdf_header(bytes) {
            let out_base = tmp_dir.join("out");
            if let Ok(status) = Command::new(pc).args(["-svg", "-f", "1", "-l", "1"]).arg(&tmp_in).arg(&out_base).status() {
                let produced = tmp_dir.join("out.svg");
                let target = if produced.is_file() { produced } else { out_base };
                if status.success() && target.is_file() {
                    if let Ok(svg_bytes) = fs::read(&target) {
                        let _ = fs::remove_dir_all(&tmp_dir);
                        return Ok(format!("data:image/svg+xml;base64,{}", base64::engine::general_purpose::STANDARD.encode(&svg_bytes)));
                    }
                }
            }
        }
    }
    let _ = fs::remove_dir_all(&tmp_dir);

    #[cfg(target_os = "macos")]
    {
        if has_pdf_header(bytes) {
            if let Some(svg_text) = macos_pdf::extract_pdf_to_svg(bytes) {
                let b64 = base64::engine::general_purpose::STANDARD.encode(svg_text.as_bytes());
                return Ok(format!("data:image/svg+xml;base64,{}", b64));
            }
        }
    }

    // 2) Fallback: crisp transparent PNG rasterization
    let png = convert_vector_to_png_bytes(ext, bytes, orig_path)?;
    Ok(format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(&png)))
}

#[tauri::command]
pub async fn convert_vector_bytes_to_data_url(
    ext: String,
    data_base64: String,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let lower_ext = ext.trim().trim_start_matches('.').to_lowercase();
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(data_base64.trim())
            .map_err(|e| format!("파일 디코딩 실패: {}", e))?;
        if lower_ext == "svg" {
            let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
            return Ok(format!("data:image/svg+xml;base64,{}", b64));
        }
        convert_vector_to_data_url(&lower_ext, &bytes, None)
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub fn save_exported_image(path: String, data_url: String) -> Result<u64, String> {
    let (_, b64) = data_url
        .split_once(',')
        .ok_or_else(|| "유효하지 않은 이미지 데이터입니다.".to_string())?;
    let bytes = base64::engine::general_purpose::STANDARD
        .decode(b64)
        .map_err(|e| e.to_string())?;
    let target = Path::new(&path);
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).map_err(|e| e.to_string())?;
    }
    fs::write(target, &bytes).map_err(|e| e.to_string())?;
    Ok(bytes.len() as u64)
}

#[tauri::command]
pub fn reveal_in_folder(path: String) -> Result<(), String> {
    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg("-R")
            .arg(&path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer")
            .arg(format!("/select,{}", path))
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        if let Some(parent) = Path::new(&path).parent() {
            Command::new("xdg-open")
                .arg(parent)
                .spawn()
                .map_err(|e| e.to_string())?;
        }
    }
    Ok(())
}

#[tauri::command]
pub async fn read_file_as_data_url(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let bytes = fs::read(&path).map_err(|e| e.to_string())?;
        let ext = Path::new(&path)
            .extension()
            .and_then(|e| e.to_str())
            .map(|s| s.to_lowercase())
            .unwrap_or_default();
        if ext == "eps" || ext == "ai" {
            return convert_vector_to_data_url(&ext, &bytes, Some(Path::new(&path)));
        }
        let mime = match ext.as_str() {
            "ttf" => "font/ttf",
            "otf" => "font/otf",
            "woff2" => "font/woff2",
            "svg" => "image/svg+xml",
            "jpg" | "jpeg" => "image/jpeg",
            "webp" => "image/webp",
            "gif" => "image/gif",
            "bmp" => "image/bmp",
            _ => "image/png",
        };
        let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
        Ok(format!("data:{};base64,{}", mime, b64))
    })
    .await
    .map_err(|e| e.to_string())?
}
