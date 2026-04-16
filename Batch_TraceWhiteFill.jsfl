/**
 * Batch Trace White Fill for Adobe Animate
 *
 * 批量将指定目录下的 PNG 图片处理为白色矢量剪影：
 *   创建新文档 → 导入 PNG → 对齐到 0,0 → 位图转矢量 →
 *   全选 → 填充纯白色 (Alpha 100%) → 导出替换原图
 *
 * 使用方法：
 *   1. 命令 > 运行命令，选择本脚本
 *   2. 选择 PNG 文件所在目录
 *   3. 在弹出面板中确认参数，点击确定
 *   4. 查看 Output 面板了解进度
 *
 * 也可将此文件放入 Animate 的 Commands 目录，
 * 即可从 命令 菜单中直接运行。
 *
 * 注意：首次使用前，建议先手动导出一张 PNG 确认导出设置
 *       为 32 位色深（含透明通道），以确保输出带透明背景。
 */
(function () {

    // ── 选择 PNG 目录 ────────────────────────────────────────
    var folderURI = fl.browseForFolderURL("选择 PNG 文件所在目录");
    if (!folderURI) return;
    if (folderURI.charAt(folderURI.length - 1) !== "/") folderURI += "/";

    var folderDisplay = FLfile.uriToPlatformPath(folderURI);

    // ── 扫描 PNG 文件 ────────────────────────────────────────
    var allFiles = FLfile.listFolder(folderURI, "files");
    if (!allFiles || allFiles.length === 0) {
        alert("该目录下没有找到任何文件！\n" + folderDisplay);
        return;
    }

    var pngFiles = [];
    for (var i = 0; i < allFiles.length; i++) {
        var name = allFiles[i];
        if (name.length > 4 &&
            name.substring(name.length - 4).toLowerCase() === ".png") {
            pngFiles.push(name);
        }
    }
    pngFiles.sort();

    if (pngFiles.length === 0) {
        alert("该目录下没有找到 PNG 文件！\n" + folderDisplay);
        return;
    }

    // ── 参数面板 ──────────────────────────────────────────────
    var panelDoc = fl.getDocumentDOM();
    var createdPanelDoc = false;
    if (!panelDoc) {
        fl.createDocument();
        panelDoc = fl.getDocumentDOM();
        createdPanelDoc = true;
    }

    var xmlStr =
        '<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<dialog title="批量位图转矢量 - 白色填充导出" buttons="accept,cancel">\n' +
        '<vbox>\n' +

        '  <label value="── 目录信息 ──" />\n' +
        '  <hbox>\n' +
        '    <label value="路径:" width="100" />\n' +
        '    <label value="' + escapeXml(folderDisplay) + '" />\n' +
        '  </hbox>\n' +
        '  <hbox>\n' +
        '    <label value="PNG 文件数:" width="100" />\n' +
        '    <label value="' + pngFiles.length + ' 张" />\n' +
        '  </hbox>\n' +
        '  <spacer />\n' +

        '  <label value="── 导出分辨率 ──" />\n' +
        '  <hbox>\n' +
        '    <label value="分辨率 (DPI):" width="130" />\n' +
        '    <textbox id="resolution" value="72" size="8" />\n' +
        '    <label value="（72=原始 / 144=2x / 288=4x）" />\n' +
        '  </hbox>\n' +
        '  <spacer />\n' +

        '  <label value="── 转换参数 (Trace Bitmap) ──" />\n' +
        '  <hbox>\n' +
        '    <label value="颜色阈值 (0-500):" width="130" />\n' +
        '    <textbox id="threshold" value="100" size="8" />\n' +
        '  </hbox>\n' +
        '  <hbox>\n' +
        '    <label value="最小区域 (像素):" width="130" />\n' +
        '    <textbox id="minArea" value="8" size="8" />\n' +
        '  </hbox>\n' +
        '  <hbox>\n' +
        '    <label value="曲线拟合:" width="130" />\n' +
        '    <menulist id="curveFit">\n' +
        '      <menupop>\n' +
        '        <menuitem label="像素 (Pixels)"             value="pixels" />\n' +
        '        <menuitem label="非常紧密 (Very Tight)"     value="very tight" />\n' +
        '        <menuitem label="紧密 (Tight)"              value="tight" />\n' +
        '        <menuitem label="正常 (Normal)"             value="normal" selected="true" />\n' +
        '        <menuitem label="平滑 (Smooth)"             value="smooth" />\n' +
        '        <menuitem label="非常平滑 (Very Smooth)"    value="very smooth" />\n' +
        '      </menupop>\n' +
        '    </menulist>\n' +
        '  </hbox>\n' +
        '  <hbox>\n' +
        '    <label value="角阈值:" width="130" />\n' +
        '    <menulist id="cornerThreshold">\n' +
        '      <menupop>\n' +
        '        <menuitem label="较多转角 (Many Corners)"   value="many corners" />\n' +
        '        <menuitem label="正常 (Normal)"             value="normal" selected="true" />\n' +
        '        <menuitem label="较少转角 (Few Corners)"    value="few corners" />\n' +
        '      </menupop>\n' +
        '    </menulist>\n' +
        '  </hbox>\n' +

        '</vbox>\n' +
        '</dialog>';

    var xmlPath = fl.configURI + "Commands/BatchTraceWhiteFill_tempDialog.xml";
    FLfile.write(xmlPath, xmlStr);

    var result = panelDoc.xmlPanel(xmlPath);
    FLfile.remove(xmlPath);

    if (createdPanelDoc) {
        fl.closeDocument(panelDoc, false);
    }

    if (result.dismiss == "cancel") return;

    // ── 解析参数 ──────────────────────────────────────────────
    var resolution      = parseInt(result.resolution, 10);
    var threshold       = parseInt(result.threshold, 10);
    var minArea         = parseInt(result.minArea, 10);
    var curveFit        = result.curveFit || "normal";
    var cornerThreshold = result.cornerThreshold || "normal";

    if (isNaN(resolution) || resolution <= 0) resolution = 72;
    if (isNaN(threshold)  || threshold < 0 || threshold > 500) threshold = 100;
    if (isNaN(minArea)    || minArea < 1) minArea = 8;

    var scale = resolution / 72;

    // ── 开始处理 ──────────────────────────────────────────────
    fl.outputPanel.clear();
    fl.trace("======================================================");
    fl.trace("  批量位图转矢量 - 白色填充导出");
    fl.trace("======================================================");
    fl.trace("目录:       " + folderDisplay);
    fl.trace("PNG 文件:   " + pngFiles.length + " 张");
    fl.trace("分辨率:     " + resolution + " DPI (缩放 " + scale + "x)");
    fl.trace("颜色阈值:   " + threshold + "  |  最小区域: " + minArea + " px");
    fl.trace("曲线拟合:   " + curveFit  + "  |  角阈值:   " + cornerThreshold);
    fl.trace("------------------------------------------------------");

    var success = 0;
    var failed  = 0;

    for (var p = 0; p < pngFiles.length; p++) {
        var fileName = pngFiles[p];
        var fileURI  = folderURI + fileName;

        try {
            // 1. 创建新文档（大画布，确保位图能完整放入）
            fl.createDocument();
            var doc = fl.getDocumentDOM();
            doc.width  = 4000;
            doc.height = 4000;

            // 2. 导入 PNG 到舞台
            doc.importFile(fileURI);

            // 3. 获取导入的位图元素
            var tl    = doc.getTimeline();
            var elems = tl.layers[0].frames[0].elements;
            var bmp   = null;

            for (var e = 0; e < elems.length; e++) {
                if (elems[e].elementType === "instance" &&
                    elems[e].instanceType === "bitmap") {
                    bmp = elems[e];
                    break;
                }
            }

            if (!bmp) {
                fl.trace("  [!] " + fileName + " — 未检测到位图元素，跳过");
                fl.closeDocument(doc, false);
                failed++;
                continue;
            }

            // 4. 获取图片原始像素尺寸
            var imgW, imgH;
            try {
                imgW = bmp.libraryItem.hPixels;
                imgH = bmp.libraryItem.vPixels;
            } catch (dimErr) {
                imgW = Math.round(bmp.width);
                imgH = Math.round(bmp.height);
            }

            if (!imgW || imgW <= 0 || !imgH || imgH <= 0) {
                fl.trace("  [!] " + fileName + " — 尺寸无效 (" + imgW + "x" + imgH + ")，跳过");
                fl.closeDocument(doc, false);
                failed++;
                continue;
            }

            // 5. 设置文档尺寸与图片一致，并对齐到 0,0
            doc.width  = imgW;
            doc.height = imgH;

            doc.selectAll();
            doc.align("left",  true);
            doc.align("top",   true);
            doc.selectNone();

            // 6. 选中位图 → 执行转换位图为矢量图
            doc.selectAll();
            doc.traceBitmap(threshold, minArea, curveFit, cornerThreshold);

            // 7. 尝试打散绘图对象
            doc.selectAll();
            try { doc.breakApart(); } catch (ba) { /* 已是原始形状，无需打散 */ }

            // 8. 选中所有矢量内容 → 填充纯白色
            //    traceBitmap 会将半透明像素与白色背景混合后合并，
            //    高颜色阈值（200+）可自然过滤掉低 Alpha 边缘区域。
            doc.selectAll();
            doc.setFillColor("#FFFFFF");

            // 9. 如需高分辨率输出，缩放矢量内容
            if (scale !== 1) {
                var newW = Math.round(imgW * scale);
                var newH = Math.round(imgH * scale);

                doc.width  = newW;
                doc.height = newH;

                doc.selectAll();
                doc.scaleSelection(scale, scale);
                doc.align("left",  true);
                doc.align("top",   true);
                doc.selectNone();
            }

            // 10. 导出 PNG（替换原图）
            doc.selectNone();
            doc.exportPNG(fileURI, true, true);

            // 11. 关闭文档（不保存）
            fl.closeDocument(doc, false);

            success++;

            // ── 输出进度条 ────────────────────────────────────
            var pct    = Math.round(((p + 1) / pngFiles.length) * 100);
            var barLen = 25;
            var filled = Math.round(barLen * pct / 100);
            var bar    = "";
            for (var b = 0; b < barLen; b++) {
                bar += (b < filled) ? "#" : "-";
            }

            var info = imgW + "x" + imgH;
            if (scale !== 1) {
                info += " → " + Math.round(imgW * scale) + "x" + Math.round(imgH * scale);
            }
            fl.trace("  [" + bar + "] " + pct + "%  | " +
                     fileName + " ✓ (" + info + ")");

        } catch (ex) {
            failed++;
            fl.trace("  [!] " + fileName + " — 出错: " + (ex.message || ex));
            try { fl.closeDocument(fl.getDocumentDOM(), false); } catch (ignore) {}
        }
    }

    // ── 完成 ──────────────────────────────────────────────────
    fl.trace("------------------------------------------------------");
    fl.trace("  处理完成！");
    fl.trace("  成功: " + success + " 张");
    if (failed > 0) fl.trace("  失败: " + failed + " 张");
    fl.trace("  输出: " + folderDisplay);
    fl.trace("======================================================");

    alert("批量处理完成！\n\n" +
          "成功: " + success + " 张\n" +
          (failed > 0 ? "失败: " + failed + " 张\n" : "") +
          "目录: " + folderDisplay);


    // ── 辅助函数 ──────────────────────────────────────────────

    function escapeXml(str) {
        return str.replace(/&/g, "&amp;")
                  .replace(/"/g, "&quot;")
                  .replace(/'/g, "&apos;")
                  .replace(/</g, "&lt;")
                  .replace(/>/g, "&gt;");
    }

})();
