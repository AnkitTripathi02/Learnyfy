import type { jsPDF as JsPDFDocument } from "jspdf";

export type ExportValue = string | number | boolean | null;

export interface ExportSection {
    name: string;
    headers: string[];
    rows: ExportValue[][];
}

const generatedAt = () => new Date().toLocaleString("en-IN");

const escapeXml = (value: string) =>
    value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");

const columnName = (columnNumber: number) => {
    let number = columnNumber;
    let name = "";

    while (number > 0) {
        const remainder = (number - 1) % 26;
        name = String.fromCharCode(65 + remainder) + name;
        number = Math.floor((number - 1) / 26);
    }

    return name;
};

const getWorksheetXml = (section: ExportSection) => {
    const allRows = [section.headers, ...section.rows];
    const columns = section.headers.map((header, index) => {
        const longestValue = section.rows.reduce(
            (longest, row) =>
                Math.max(longest, String(row[index] ?? "").length),
            header.length,
        );

        return `<col min="${index + 1}" max="${index + 1}" width="${Math.min(
            Math.max(longestValue + 2, 12),
            48,
        )}" customWidth="1"/>`;
    });
    const rows = allRows.map((row, rowIndex) => {
        const cells = section.headers.map((_, columnIndex) => {
            const reference = `${columnName(columnIndex + 1)}${rowIndex + 1}`;
            const value = row[columnIndex];

            if (value === null || value === undefined || value === "") {
                return `<c r="${reference}"/>`;
            }
            if (typeof value === "number" && Number.isFinite(value)) {
                return `<c r="${reference}"${rowIndex === 0 ? ' s="1"' : ""}><v>${value}</v></c>`;
            }
            if (typeof value === "boolean") {
                return `<c r="${reference}"${rowIndex === 0 ? ' s="1"' : ""} t="b"><v>${value ? 1 : 0}</v></c>`;
            }

            return `<c r="${reference}"${rowIndex === 0 ? ' s="1"' : ""} t="inlineStr"><is><t xml:space="preserve">${escapeXml(
                String(value),
            )}</t></is></c>`;
        });

        return `<row r="${rowIndex + 1}">${cells.join("")}</row>`;
    });
    const lastColumn = columnName(section.headers.length);

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="18"/>
<cols>${columns.join("")}</cols>
<sheetData>${rows.join("")}</sheetData>
<autoFilter ref="A1:${lastColumn}${allRows.length}"/>
</worksheet>`;
};

export const exportToExcel = async (
    filename: string,
    sections: ExportSection[],
) => {
    const { strToU8, zipSync } = await import("fflate");
    const safeSections = sections.map((section, index) => {
        const name =
            section.name.replace(/[\\/?*:[\]]/g, "").slice(0, 31) ||
            `Report ${index + 1}`;
        return { ...section, name };
    });
    const worksheetFiles = safeSections.map((section, index) => ({
        [`xl/worksheets/sheet${index + 1}.xml`]: strToU8(
            getWorksheetXml(section),
        ),
    }));
    const workbookSheets = safeSections
        .map(
            (section, index) =>
                `<sheet name="${escapeXml(section.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
        )
        .join("");
    const worksheetRelationships = safeSections
        .map(
            (_, index) =>
                `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
        )
        .join("");
    const worksheetOverrides = safeSections
        .map(
            (_, index) =>
                `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
        )
        .join("");
    const files = Object.assign(
        {
            "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${worksheetOverrides}
</Types>`),
            "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`),
            "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView/></bookViews><sheets>${workbookSheets}</sheets></workbook>`),
            "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${worksheetRelationships}
<Relationship Id="rId${safeSections.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`),
            "xl/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF51347E"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`),
        },
        ...worksheetFiles,
    );
    const archive = zipSync(files, { level: 6 });
    const blob = new Blob([new Uint8Array(archive).buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
};

export const exportToPdf = async (
    filename: string,
    title: string,
    sections: ExportSection[],
) => {
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
    ]);
    const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
    });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 14;
    let cursorY = 34;
    const dateLabel = generatedAt();

    pdf.setProperties({ title, subject: "LearnyFy admin export" });
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(18);
    pdf.setTextColor(34, 24, 55);
    pdf.text(title, margin, 17);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.setTextColor(100, 100, 110);
    pdf.text(`Generated: ${dateLabel}`, margin, 24);

    sections.forEach((section) => {
        if (cursorY > pageHeight - 28) {
            pdf.addPage();
            cursorY = 20;
        }

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(12);
        pdf.setTextColor(34, 24, 55);
        pdf.text(section.name, margin, cursorY);

        autoTable(pdf, {
            startY: cursorY + 4,
            head: [section.headers],
            body: section.rows.length
                ? section.rows.map((row) =>
                    row.map((value) => String(value ?? "")),
                )
                : [section.headers.map((_, index) =>
                    index === 0 ? "No records" : "",
                )],
            theme: "grid",
            margin: { left: margin, right: margin, top: 18, bottom: 18 },
            showHead: "everyPage",
            rowPageBreak: "avoid",
            styles: {
                font: "helvetica",
                fontSize: 8,
                cellPadding: 2.5,
                overflow: "linebreak",
                textColor: [45, 45, 55],
                lineColor: [220, 220, 228],
            },
            headStyles: {
                fillColor: [81, 52, 126],
                textColor: [255, 255, 255],
                fontStyle: "bold",
            },
            alternateRowStyles: {
                fillColor: [247, 246, 250],
            },
            willDrawPage: () => {
                if (pdf.getNumberOfPages() > 1) {
                    pdf.setFont("helvetica", "normal");
                    pdf.setFontSize(8);
                    pdf.setTextColor(120, 120, 130);
                    pdf.text(`${title} - continued`, margin, 10);
                }
            },
        });

        const lastTableY = (
            pdf as JsPDFDocument & { lastAutoTable?: { finalY?: number } }
        ).lastAutoTable?.finalY;
        cursorY = (lastTableY ?? cursorY + 4) + 10;
    });

    const pageCount = pdf.getNumberOfPages();
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
        pdf.setPage(pageNumber);
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(8);
        pdf.setTextColor(120, 120, 130);
        pdf.text(`Generated: ${dateLabel}`, margin, pageHeight - 8);
        pdf.text(
            `Page ${pageNumber} of ${pageCount}`,
            pageWidth - margin,
            pageHeight - 8,
            { align: "right" },
        );
    }

    pdf.save(`${filename}.pdf`);
};
