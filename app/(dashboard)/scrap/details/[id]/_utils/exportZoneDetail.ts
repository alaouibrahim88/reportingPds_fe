import XLSX from "xlsx-js-style";
import { saveAs } from "file-saver";
import { withUnit, type ScrapMode } from "@/app/(dashboard)/scrap/_utils/scrapUnits";

// ─── Local types (mirrors ZoneData shape in CollapsibleZoneTable) ─────────────
type WeekItem  = { weekNum?: number; value: number };
type MonthItem = { name: string; weeks: WeekItem[]; total: number };
type CellItem  = { name: string; type: "Projet" | "Serie"; months: MonthItem[] };
// Scrap types listed under each zone, above its TOTAL row; together they add up to TOTAL
export const SCRAP_TYPES = ["Process", "Matière", "Machine", "Démarrage"] as const;
export type ScrapType = (typeof SCRAP_TYPES)[number];

export type ScrapTypeWeekField = "process" | "matiere" | "machine" | "demarrage";
export type ScrapTypeMonthField = `total_mois_${ScrapTypeWeekField}`;

// API fields of each type: weekly value (next to couts) and month total (next to total_mois)
export const SCRAP_TYPE_FIELDS: Record<ScrapType, { week: ScrapTypeWeekField; month: ScrapTypeMonthField }> = {
  Process:   { week: "process",   month: "total_mois_process" },
  Matière:   { week: "matiere",   month: "total_mois_matiere" },
  Machine:   { week: "machine",   month: "total_mois_machine" },
  Démarrage: { week: "demarrage", month: "total_mois_demarrage" },
};

// Per type, same layout as ZoneItem.totals
export type ScrapTypeTotals = Record<ScrapType, number[][]>;

type ZoneItem  = {
  key: string;
  weeksPerMonth: Record<string, number[]>;
  cells: CellItem[];
  totals: number[][];  // [monthIndex][weekIndex..., monthTotal]
  typeTotals?: ScrapTypeTotals;
  mode?: ScrapMode;       // unit of its values (kg for KNITTING in QTY), else the page's
  isSelection?: boolean;  // narrowed to some cells: totals cover only those cells
};

type DetailedMonth = { weeks: Record<string, number>; total: number };
type DetailedCell  = { type: "Projet" | "Serie"; months: Record<string, DetailedMonth> };
type DetailedZone  = { cells: Record<string, DetailedCell> };

// ─── Cell style type ──────────────────────────────────────────────────────────
type CellStyle = {
  fill?:      { patternType: string; fgColor: { rgb: string } };  // rgb not argb
  font?:      { name?: string; sz?: number; bold?: boolean; italic?: boolean; color?: { rgb: string } };
  alignment?: { horizontal?: string; vertical?: string; wrapText?: boolean };
  border?:    {
    top?:    { style: string; color?: { argb: string } };
    bottom?: { style: string; color?: { argb: string } };
    left?:   { style: string; color?: { argb: string } };
    right?:  { style: string; color?: { argb: string } };
  };
};

// ─── Colour palette (mirrors the UI) ─────────────────────────────────────────
const C = {
  ZONE_BG:      "1E3A5F",
  ZONE_FG:      "FFFFFF",
  MONTH_BG:     "2D6A9F",
  MONTH_FG:     "FFFFFF",
  WEEK_BG:      "D6E4F0",
  WEEK_FG:      "1A3350",
  TOTAL_HDR_BG: "1A6B3A",
  TOTAL_HDR_FG: "FFFFFF",
  PROJET_BG:    "EBF5FB",
  SERIE_BG:     "FDFEFE",
  TOTAL_BG:     "D5E8F7",
  TOTAL_FG:     "1A3350",
  GRAND_TOTAL:  "BDD7EE",
};

// ─── Style helpers ────────────────────────────────────────────────────────────
function argbFill(hex: string): CellStyle["fill"] {
  const rgb = hex.replace(/^FF/, ""); // strip alpha if present, xlsx-js-style wants 6-char RGB
  return { patternType: "solid", fgColor: { rgb } };
}

function argbFont(hex: string, bold = false, sz = 9, italic = false): CellStyle["font"] {
  const rgb = hex.replace(/^FF/, "");
  return { name: "Arial", sz, bold, italic, color: { rgb } };
}

const THIN_BORDER: CellStyle["border"] = {
  top:    { style: "thin",   color: { argb: "B0C4DE" } },
  bottom: { style: "thin",   color: { argb: "B0C4DE" } },
  left:   { style: "thin",   color: { argb: "B0C4DE" } },
  right:  { style: "thin",   color: { argb: "B0C4DE" } },
};

const THICK_BOTTOM_BORDER: CellStyle["border"] = {
  ...THIN_BORDER,
  bottom: { style: "medium", color: { argb: "2D6A9F" } },
};

// ─── Worksheet cell helpers ───────────────────────────────────────────────────
function setCell(
  ws: XLSX.WorkSheet,
  r: number,
  col: number,
  value: string | number | null,
  style: CellStyle
) {
  const addr = XLSX.utils.encode_cell({ r, c: col });
  ws[addr] = {
    v: value ?? "",
    t: typeof value === "number" ? "n" : "s",
    s: style,
  };
}

function mergeRow(
  ws: XLSX.WorkSheet,
  r: number,
  c0: number,
  c1: number,
  value: string,
  style: CellStyle
) {
  setCell(ws, r, c0, value, style);
  for (let col = c0 + 1; col <= c1; col++) setCell(ws, r, col, null, style);
  if (!ws["!merges"]) ws["!merges"] = [];
  ws["!merges"].push({ s: { r, c: c0 }, e: { r, c: c1 } });
}

// ─── Main export function ─────────────────────────────────────────────────────
/**
 * Export the Zone Details table to a richly formatted Excel file.
 *
 * Usage in CollapsibleZoneTable.tsx:
 *   import { exportZoneDetailToExcel } from "@/utils/exportZoneDetail";
 *
 *   const handleExport = () => {
 *     exportZoneDetailToExcel(
 *       zonesData,
 *       viewMode,
 *       {
 *         fileName: `zoneDetail_${new Date().toISOString().slice(0, 10)}.xlsx`,
 *         expandedZones,
 *         detailedData,
 *         months,
 *       }
 *     );
 *   };
 */
export function exportZoneDetailToExcel(
  zonesData: ZoneItem[],
  viewMode: "price" | "Qty" = "Qty",
  options?: {
    fileName?: string;
    expandedZones?: Record<string, boolean>;
    detailedData?: Record<string, DetailedZone>;
    months?: string[];
  }
) {
  if (!zonesData || zonesData.length === 0) return;

  const fileName = options?.fileName ?? "zoneDetail_export.xlsx";
  const expandedZones = options?.expandedZones ?? {};
  const detailedData = options?.detailedData ?? {};

  const wb = XLSX.utils.book_new();
  const ws: XLSX.WorkSheet = {};

  const wpm    = zonesData[0].weeksPerMonth;
  const months =
    options?.months && options.months.length > 0
      ? options.months
      : zonesData[0]?.cells[0]?.months.map((m) => m.name) || Object.keys(wpm);

  // ── Column index map ───────────────────────────────────────────────────────
  // Col 0: zone label | Col 1: type label | then weeks + totals per month
  const FIXED = 2;
  const colMap: Record<string, number> = {};
  let c = FIXED;
  for (const m of months) {
    for (const wk of wpm[m]) { colMap[`${m}_${wk}`] = c++; }
    colMap[`${m}_total`] = c++;
  }
  const NCOLS = c;

  // ── Row 0 — "NATURE" + month group headers ────────────────────────────────
  mergeRow(ws, 0, 0, FIXED - 1, "NATURE", {
    fill:      argbFill(C.ZONE_BG),
    font:      argbFont(C.ZONE_FG, true),
    alignment: { horizontal: "center", vertical: "center" },
    border:    THIN_BORDER,
  });
  for (const m of months) {
    const wks   = wpm[m];
    const start = colMap[`${m}_${wks[0]}`];
    const end   = colMap[`${m}_total`];
    mergeRow(ws, 0, start, end, m, {
      fill:      argbFill(C.MONTH_BG),
      font:      argbFont(C.MONTH_FG, true),
      alignment: { horizontal: "center", vertical: "center" },
      border:    THIN_BORDER,
    });
  }

  // ── Row 1 — "Zone" + week sub-headers ────────────────────────────────────
  mergeRow(ws, 1, 0, FIXED - 1, "Zone", {
    fill:      argbFill(C.WEEK_BG),
    font:      argbFont(C.WEEK_FG, true),
    alignment: { horizontal: "center", vertical: "center" },
    border:    THIN_BORDER,
  });
  for (const m of months) {
    for (const wk of wpm[m]) {
      setCell(ws, 1, colMap[`${m}_${wk}`], `WK${wk}`, {
        fill:      argbFill(C.WEEK_BG),
        font:      argbFont(C.WEEK_FG, true),
        alignment: { horizontal: "center", vertical: "center" },
        border:    THIN_BORDER,
      });
    }
    setCell(ws, 1, colMap[`${m}_total`], `Total ${m}`, {
      fill:      argbFill(C.TOTAL_HDR_BG),
      font:      argbFont(C.TOTAL_HDR_FG, true),
      alignment: { horizontal: "center", vertical: "center" },
      border:    THIN_BORDER,
    });
  }

  // ── Data rows ─────────────────────────────────────────────────────────────
  let r = 2;

  const mutedCell: CellStyle = {
    font:      argbFont("94A3B8"),
    alignment: { horizontal: "center", vertical: "center" },
    border:    THIN_BORDER,
  };

  for (const zone of zonesData) {
    const fmt = (v: number): string | number => withUnit(v, zone.mode ?? viewMode);
    const weeksPerMonth = zone.weeksPerMonth || {};
    const isExpanded = !!expandedZones[zone.key];
    const zoneDetails = detailedData[zone.key];

    const projetCell = zone.cells.find((cell) => cell.type === "Projet");
    const serieCell = zone.cells.find((cell) => cell.type === "Serie");

    // Zone row (Projet)
    {
      const base: CellStyle = {
        fill:      argbFill(C.PROJET_BG),
        font:      argbFont("000000"),
        alignment: { horizontal: "center", vertical: "center" },
        border:    THIN_BORDER,
      };

      setCell(
        ws,
        r,
        0,
        `${isExpanded ? "▼" : "+"} ${zone.key}`,
        {
          ...base,
          font:      argbFont(C.WEEK_FG, true),
          alignment: { horizontal: "left", vertical: "center" },
        }
      );
      setCell(ws, r, 1, "Projet", {
        ...base,
        font:      argbFont("2D6A9F", true),
        alignment: { horizontal: "left", vertical: "center" },
      });

      months.forEach((m, mi) => {
        const monthData = projetCell?.months[mi];
        const monthWeeks = weeksPerMonth[m] || [];
        monthWeeks.forEach((weekNum) => {
          const weekData = monthData?.weeks.find((w) => w.weekNum === weekNum);
          setCell(ws, r, colMap[`${m}_${weekNum}`], fmt(weekData?.value || 0), base);
        });
        setCell(ws, r, colMap[`${m}_total`], fmt(monthData?.total || 0), {
          ...base,
          fill: argbFill(C.GRAND_TOTAL),
          font: argbFont(C.TOTAL_FG, true),
        });
      });
      r++;
    }

    if (isExpanded && zoneDetails) {
      const cellNames = Object.keys(zoneDetails.cells);

      for (const cellName of cellNames) {
        const cell = zoneDetails.cells[cellName];
        const isProjet = cell.type === "Projet";
        const rowBg    = isProjet ? C.PROJET_BG : C.SERIE_BG;
        const labelFg = isProjet ? "2D6A9F" : "1A6B3A";
        const base: CellStyle = {
          fill:      argbFill(rowBg),
          font:      argbFont("000000"),
          alignment: { horizontal: "center", vertical: "center" },
          border:    THIN_BORDER,
        };

        setCell(ws, r, 0, cellName, {
          ...base,
          alignment: { horizontal: "left", vertical: "center" },
        });
        setCell(ws, r, 1, cell.type, {
          ...base,
          font:      argbFont(labelFg, true),
          alignment: { horizontal: "left", vertical: "center" },
        });

        months.forEach((m) => {
          const monthData = cell.months[m] || { weeks: {}, total: 0 };
          const monthWeeks = weeksPerMonth[m] || [];
          monthWeeks.forEach((weekNum) => {
            setCell(
              ws,
              r,
              colMap[`${m}_${weekNum}`],
              fmt(monthData.weeks[String(weekNum)] || 0),
              base
            );
          });
          setCell(ws, r, colMap[`${m}_total`], fmt(monthData.total || 0), {
            ...base,
            fill: argbFill(C.GRAND_TOTAL),
            font: argbFont(C.TOTAL_FG, true),
          });
        });
        r++;
      }
    } else {
      // Serie row (collapsed summary)
      if (serieCell) {
        const base: CellStyle = {
          fill:      argbFill(C.SERIE_BG),
          font:      argbFont("000000"),
          alignment: { horizontal: "center", vertical: "center" },
          border:    THIN_BORDER,
        };

        setCell(ws, r, 0, "", base);
        setCell(ws, r, 1, "Serie", {
          ...base,
          font:      argbFont("1A6B3A", true),
          alignment: { horizontal: "left", vertical: "center" },
        });

        months.forEach((m, mi) => {
          const monthData = serieCell?.months[mi];
          const monthWeeks = weeksPerMonth[m] || [];
          monthWeeks.forEach((weekNum) => {
            const weekData = monthData?.weeks.find((w) => w.weekNum === weekNum);
            setCell(ws, r, colMap[`${m}_${weekNum}`], fmt(weekData?.value || 0), base);
          });
          setCell(ws, r, colMap[`${m}_total`], fmt(monthData?.total || 0), {
            ...base,
            fill: argbFill(C.GRAND_TOTAL),
            font: argbFont(C.TOTAL_FG, true),
          });
        });
        r++;
      }
    }

    // Process / Matière / Machine / Démarrage rows
    SCRAP_TYPES.forEach((scrapType) => {
      const typeTotals = zone.typeTotals?.[scrapType];
      setCell(ws, r, 0, "", mutedCell);
      setCell(ws, r, 1, scrapType, {
        ...mutedCell,
        font:      argbFont(C.WEEK_FG, false, 9, true),
        alignment: { horizontal: "left", vertical: "center" },
      });
      const valueCell: CellStyle = { ...mutedCell, font: argbFont("475569") };
      months.forEach((m, mi) => {
        const monthWeeks = weeksPerMonth[m] || [];
        const monthValues = typeTotals?.[mi] ?? [];
        monthWeeks.forEach((weekNum, wi) => {
          setCell(ws, r, colMap[`${m}_${weekNum}`], fmt(monthValues[wi] ?? 0), valueCell);
        });
        setCell(ws, r, colMap[`${m}_total`], fmt(monthValues[monthWeeks.length] ?? 0), {
          ...valueCell,
          fill: argbFill(C.PROJET_BG),
        });
      });
      r++;
    });

    // TOTAL row
    const totalStyle: CellStyle = {
      fill:      argbFill(C.TOTAL_BG),
      font:      argbFont(C.TOTAL_FG, true),
      alignment: { horizontal: "center", vertical: "center" },
      border:    THICK_BOTTOM_BORDER,
    };
    setCell(ws, r, 0, "", totalStyle);
    setCell(ws, r, 1, zone.isSelection ? "TOTAL sélection" : "TOTAL", {
      ...totalStyle,
      alignment: { horizontal: "left", vertical: "center" },
    });
    months.forEach((m, mi) => {
      const monthWeeks = weeksPerMonth[m] || [];
      const monthTotals = zone.totals[mi] ?? [];

      monthWeeks.forEach((wk, wi) => {
        setCell(ws, r, colMap[`${m}_${wk}`], fmt(monthTotals[wi] ?? 0), totalStyle);
      });

      // Whole zone, expanded or not: zone-level Projet + Serie month totals
      const projetTotal = projetCell?.months[mi]?.total ?? 0;
      const serieTotal = serieCell?.months[mi]?.total ?? 0;

      const correctMonthTotal = zone.isSelection
        ? monthTotals[monthWeeks.length] ?? 0
        : projetTotal + serieTotal;

      setCell(ws, r, colMap[`${m}_total`], fmt(correctMonthTotal), {
        ...totalStyle,
        fill: argbFill(C.GRAND_TOTAL),
      });
    });

    r++;
  }

  // ── Column widths, row heights, sheet range ───────────────────────────────
  ws["!cols"] = [{ wch: 14 }, { wch: 10 }, ...Array(NCOLS - FIXED).fill({ wch: 9 })];
  ws["!rows"] = [{ hpt: 16 }, { hpt: 14 }];
  ws["!ref"]  = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: r - 1, c: NCOLS - 1 } });

  XLSX.utils.book_append_sheet(wb, ws, "Zone Details");

  const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  saveAs(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    fileName
  );
}
