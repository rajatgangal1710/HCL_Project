import { MONTH_NAMES } from '../data/rawSalesData';

export function normalizeDate(rawDate) {
  if (!rawDate) return null;
  const str = String(rawDate).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    return str;
  }
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    const [mm, dd, yyyy] = str.split("/");
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(str)) {
    const [dd, mm, yyyy] = str.split("-");
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }
  const parsed = new Date(str);
  if (!isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

export function normalizeRegion(rawRegion) {
  if (!rawRegion) return "Unknown";
  const clean = String(rawRegion).trim().toLowerCase();
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function runCleaningPipeline(rawRows) {
  const seenOrders = new Set();
  const cleaned = [];
  const auditLogs = [];

  let nullRowsRemoved = 0;
  let duplicateRowsRemoved = 0;
  let negativeRowsRemoved = 0;
  let datesStandardized = 0;
  let regionsStandardized = 0;

  rawRows.forEach((row) => {
    const orderId = row.orderId || row.order_id;
    const productName = row.productName || row.product_name;
    const rawSales = Number(row.sales);
    const rawProfit = Number(row.profit ?? rawSales * 0.2);
    const rawDate = row.orderDate || row.order_date;
    const rawRegion = row.region;

    if (!orderId || !productName || row.sales === null || row.sales === undefined || Number.isNaN(rawSales)) {
      nullRowsRemoved++;
      auditLogs.push({
        type: "NULL_DROPPED",
        severity: "error",
        orderId: orderId || "MISSING_ID",
        detail: `Dropped row #${row.rowId || "?"} due to null Order ID, Product Name, or Sales value.`
      });
      return;
    }

    if (seenOrders.has(orderId)) {
      duplicateRowsRemoved++;
      auditLogs.push({
        type: "DUPLICATE_REMOVED",
        severity: "warning",
        orderId,
        detail: `Removed duplicate transaction for ${orderId} (${productName}, $${rawSales.toLocaleString()}).`
      });
      return;
    }
    seenOrders.add(orderId);

    if (rawSales <= 0) {
      negativeRowsRemoved++;
      auditLogs.push({
        type: "NEGATIVE_ANOMALY",
        severity: "error",
        orderId,
        detail: `Quarantined negative/zero sales amount ($${rawSales.toLocaleString()}) on ${orderId}.`
      });
      return;
    }

    const isoDate = normalizeDate(rawDate);
    if (!isoDate) {
      nullRowsRemoved++;
      auditLogs.push({
        type: "DATE_INVALID",
        severity: "error",
        orderId,
        detail: `Dropped ${orderId} due to unparseable date "${rawDate}".`
      });
      return;
    }
    if (isoDate !== String(rawDate).trim()) {
      datesStandardized++;
      auditLogs.push({
        type: "DATE_FIXED",
        severity: "info",
        orderId,
        detail: `Standardized date format "${rawDate}" -> "${isoDate}" on ${orderId}.`
      });
    }

    const cleanRegion = normalizeRegion(rawRegion);
    if (cleanRegion !== String(rawRegion).trim()) {
      regionsStandardized++;
      auditLogs.push({
        type: "REGION_NORMALIZED",
        severity: "info",
        orderId,
        detail: `Normalized region casing "${rawRegion}" -> "${cleanRegion}" on ${orderId}.`
      });
    }

    const [yearStr, monthStr] = isoDate.split("-");
    const monthIndex = parseInt(monthStr, 10) - 1;

    cleaned.push({
      rowId: row.rowId || cleaned.length + 1,
      orderId,
      orderDate: isoDate,
      year: yearStr,
      monthIndex,
      monthLabel: MONTH_NAMES[monthIndex] || monthStr,
      region: cleanRegion,
      category: row.category || "General",
      subCategory: row.subCategory || row.sub_category || "Standard",
      productName,
      customerName: row.customerName || row.customer_name || "Retail Customer",
      segment: row.segment || "Consumer",
      quantity: Number(row.quantity) || 1,
      unitPrice: Number(row.unitPrice || row.unit_price) || rawSales,
      sales: rawSales,
      profit: rawProfit
    });
  });

  return {
    cleaned,
    stats: {
      rawCount: rawRows.length,
      cleanCount: cleaned.length,
      nullRowsRemoved,
      duplicateRowsRemoved,
      negativeRowsRemoved,
      datesStandardized,
      regionsStandardized,
      totalCleanSales: cleaned.reduce((acc, r) => acc + r.sales, 0),
      totalRawSales: rawRows.reduce((acc, r) => acc + (Number(r.sales) || 0), 0)
    },
    auditLogs
  };
}
