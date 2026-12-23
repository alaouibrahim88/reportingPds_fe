"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import { workflowData } from "@/app/(dashboard)/workflows/_components/data/workflowData";
import CollapsibleZoneTable, { ApiResponse } from "./CollapsibleZoneTable";
import { fetchAllZones, fetchCellByZone, getOperators } from "@/actions/scrap";
import DetailsHeader from "./_components/DetailsHeader";
import OperatorDetailsTable from "./_components/OperatorDetailsTable";
import { Cell, Zone } from "@/types";
import { GetZoneDetails } from "@/actions/scrap/details";
import { KG_ZONE, zoneMode, type ScrapMode } from "@/app/(dashboard)/scrap/_utils/scrapUnits";

export default function DetailsPage({ params }: { params: { id: string } }) {
  const [selectedCell, setSelectedCell] = useState("");
  // Opens in Price; the Price / QTY switch in the header changes it
  const [viewMode, setViewMode] = useState<"price" | "Qty">("price");
  // Open on the current month (and its year) instead of a fixed January
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(() => String(new Date().getMonth() + 1));
  const [allZones, setAllZones] = useState<Zone[]>([]);
  const [selectedZone, setSelectedZone] = useState("");
  const [allCells, setAllCells] = useState<Cell[]>([]);
  const [operatorData, setOperatorData] = useState<any[]>([]);
  // KNITTING articles in KG in Syspro
  const [kgArticles, setKgArticles] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [weekNumbers, setWeekNumbers] = useState<number[]>([]);
  const [monthData, setMonthData] = useState<{ [key: string]: string[] }>({});
  const [zoneTableData, setZoneTableData] = useState<ApiResponse | null>(null);

   useEffect(() => {
    fetchAllZones().then(setAllZones);
  }, []);

  useEffect(() => {
    let cancelled = false;

    const fetchZoneTableData = async () => {
      try {
        const kgZoneMode = zoneMode(viewMode, KG_ZONE);
        const [data, kgZoneData] = await Promise.all([
          GetZoneDetails(selectedYear, viewMode, selectedMonth),
          kgZoneMode === viewMode ? null : GetZoneDetails(selectedYear, kgZoneMode, selectedMonth),
        ]);
        if (cancelled) return;
        // Each zone keeps the mode of its values, so a unit is never shown on the previous numbers
        setZoneTableData({
          ...data,
          zonesType: data.zonesType.map((zone) =>
            zone.zone === KG_ZONE
              ? { ...(kgZoneData?.zonesType.find((item) => item.zone === KG_ZONE) ?? zone), mode: kgZoneMode }
              : { ...zone, mode: viewMode }
          ),
        });
      } catch (error) {
        console.error("Error fetching zone table data:", error);
      }
    };

    fetchZoneTableData();

    return () => {
      cancelled = true;
    };
  }, [selectedYear, viewMode, selectedMonth]);

  const isKgZone = selectedZone === KG_ZONE;
  const articleMode = zoneMode(viewMode, selectedZone);

  useEffect(() => {
    let cancelled = false;

    const fetchAllCells = async () => {
      if (!selectedZone) {
        setAllCells([]);
        setSelectedCell("");
        return;
      }

      setSelectedCell("");

      try {
        const cells = await fetchCellByZone(selectedZone);

        if (!cancelled) {
          setAllCells(cells);
        }
      } catch (error) {
        console.error("Error fetching cells for zone:", error);

        if (!cancelled) {
          setAllCells([]);
        }
      }
    };

    fetchAllCells();

    return () => {
      cancelled = true;
    };
  }, [selectedZone]);

  useEffect(() => {
    let cancelled = false;

    const fetchOperatorData = async () => {
      if (!selectedCell) {
        setOperatorData([]);
        setKgArticles([]);
        setWeekNumbers([]);
        setMonthData({});
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      try {
        const load = async (mode: ScrapMode): Promise<any[]> => {
          const data = await getOperators(selectedYear, parseInt(selectedMonth), selectedCell, mode);
          return Array.isArray(data?.getDataStockCodeCell) ? data.getDataStockCodeCell : [];
        };
        // KNITTING: the kg list tells which costs are per kg
        const [articles, inKg] = await Promise.all([
          load(articleMode),
          isKgZone && articleMode !== "kg" ? load("kg") : null,
        ]);
        if (cancelled) return;
        setKgArticles((inKg ?? (articleMode === "kg" ? articles : [])).map((article) => article.stockCode));

        // Weeks and months of every article (not only the first one), in the order received;
        // a cell without data clears the previous cell's rows
        const weeks: number[] = [];
        const months: { [key: string]: string[] } = {};
        articles.forEach((article) =>
          (article.details ?? []).forEach((detail: any) => {
            if (!weeks.includes(detail.semaine)) weeks.push(detail.semaine);
            if (!months[detail.mois]) months[detail.mois] = [];
            if (!months[detail.mois].includes(`wk${detail.semaine}`)) {
              months[detail.mois].push(`wk${detail.semaine}`);
            }
          })
        );

        setOperatorData(articles);
        setWeekNumbers(weeks);
        setMonthData(months);
      } catch (error) {
        console.error("Error fetching operator data:", error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchOperatorData();

    return () => {
      cancelled = true;
    };
  }, [selectedYear, selectedMonth, selectedCell, articleMode, isKgZone]);

  // Find the zone data based on the ID
  const zoneDetail = workflowData.zoneData
    .flatMap((zone) => zone.details)
    .find((detail) => detail.id === parseInt(params.id));

  if (!zoneDetail) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <h1 className="text-2xl font-bold mb-4">Zone not found</h1>
        <Link href="/">
          <Button>Return to Scrap</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="pb-2 px-4">
      {/* Title Section — compact to leave room for the table */}
      <div className="flex items-center justify-between mb-2 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-10 py-2">
        <div className="flex items-center gap-4">
          <Link href="/">
            <Button
              variant="ghost"
              size="sm"
              className="hover:bg-muted/50 -ml-2 h-8 w-8 p-0 rounded-full"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>

          <DetailsHeader viewMode={viewMode} />
        </div>

        <div className="flex items-center gap-3">
          <DetailsHeader.Controls
            viewMode={viewMode}
            setViewMode={setViewMode}
            selectedYear={selectedYear}
            setSelectedYear={setSelectedYear}
            selectedMonth={selectedMonth}
            setSelectedMonth={setSelectedMonth}
          />
        </div>
      </div>

      {/* Details Overview */}
      <div className="space-y-4">
        {/* First Table */}
        <CollapsibleZoneTable
          viewMode={viewMode}
          year={selectedYear}
          month={selectedMonth}
          data={zoneTableData}
        />

        {/* Operator Details Table */}
        <OperatorDetailsTable
          key={selectedYear}
          mode={articleMode}
          kgArticles={kgArticles}
          allZones={allZones}
          allCells={allCells}
          selectedZone={selectedZone}
          setSelectedZone={setSelectedZone}
          setSelectedCell={setSelectedCell}
          selectedCell={selectedCell}
          isLoading={isLoading}
          operatorData={operatorData}
          monthData={monthData}
          weekNumbers={weekNumbers}
        />
      </div>
    </div>
  );
}