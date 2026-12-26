import { useMemo, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  Users,
  House,
  CalendarDays,
  RefreshCw,
  Printer,
  Save
} from "lucide-react";
import {
  exportReportCsv,
  previewReport,
  saveHouseholdClassification,
  searchReportHouseholds,
  type ReportRequest,
  type ReportResult,
  type ReportType,
  type ReportHouseholdOption
} from "../../services/reports.service";
import "./reports.css";

interface Props {
  canManageClassifications: boolean;
}

const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

const reportOptions: Array<{
  id: ReportType;
  title: string;
  description: string;
  group: string;
}> = [
  {
    id: "elderly",
    title: "Người cao tuổi",
    description: "Lọc người đủ độ tuổi theo ngày thống kê hoặc ngày sinh nhật trong khoảng thời gian.",
    group: "Nhân khẩu"
  },
  {
    id: "children",
    title: "Trẻ em",
    description: "Thống kê trẻ em theo độ tuổi tại ngày xác định.",
    group: "Nhân khẩu"
  },
  {
    id: "residents_by_age",
    title: "Nhân khẩu theo độ tuổi",
    description: "Lọc danh sách nhân khẩu theo khoảng tuổi, giới tính và thôn.",
    group: "Nhân khẩu"
  },
  {
    id: "household_classification",
    title: "Hộ nghèo, cận nghèo, trung bình",
    description: "Tra cứu phân loại hộ theo thời gian hiệu lực của quyết định.",
    group: "Hộ gia đình"
  }
];

const classificationLabels: Record<string, string> = {
  poor: "Hộ nghèo",
  near_poor: "Hộ cận nghèo",
  average: "Hộ trung bình",
  other: "Khác"
};

function formatCell(value: unknown, key: string) {
  if (value === null || value === undefined || value === "") return "—";
  if (key === "gender") {
    return ({ male: "Nam", female: "Nữ", other: "Khác" } as Record<string, string>)[String(value)] || String(value);
  }
  return String(value);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function ReportsPage({ canManageClassifications }: Props) {
  const [reportType, setReportType] = useState<ReportType>("elderly");
  const [mode, setMode] = useState<"range" | "exact" | "minimum" | "birthday_range">("minimum");
  const [minAge, setMinAge] = useState("60");
  const [maxAge, setMaxAge] = useState("100");
  const [age, setAge] = useState("60");
  const [asOfDate, setAsOfDate] = useState(today);
  const [startDate, setStartDate] = useState(`${today.slice(0, 4)}-01-01`);
  const [endDate, setEndDate] = useState(`${today.slice(0, 4)}-12-31`);
  const [hamlet, setHamlet] = useState("");
  const [classification, setClassification] = useState("all");
  const [result, setResult] = useState<ReportResult | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  const [householdKeyword, setHouseholdKeyword] = useState("");
  const [householdOptions, setHouseholdOptions] = useState<ReportHouseholdOption[]>([]);
  const [selectedHousehold, setSelectedHousehold] = useState("");
  const [newClassification, setNewClassification] = useState("poor");
  const [effectiveFrom, setEffectiveFrom] = useState(today);
  const [decisionNumber, setDecisionNumber] = useState("");
  const [decisionDate, setDecisionDate] = useState("");
  const [classificationNotes, setClassificationNotes] = useState("");
  const [savingClassification, setSavingClassification] = useState(false);
  const [classificationMessage, setClassificationMessage] = useState("");

  const selectedOption = reportOptions.find(item => item.id === reportType)!;
  const request = useMemo<ReportRequest>(() => ({
    reportType,
    filters: reportType === "household_classification"
      ? { asOfDate, classification, hamlet }
      : {
          mode,
          minAge: Number(minAge),
          maxAge: Number(maxAge),
          age: Number(age),
          asOfDate,
          startDate,
          endDate,
          hamlet
        }
  }), [reportType, mode, minAge, maxAge, age, asOfDate, startDate, endDate, hamlet, classification]);

  const pageSize = 50;
  const visibleRows = result?.rows.slice((page - 1) * pageSize, page * pageSize) || [];
  const pageCount = Math.max(1, Math.ceil((result?.total || 0) / pageSize));

  function chooseReport(type: ReportType) {
    setReportType(type);
    setResult(null);
    setError("");
    setPage(1);
    if (type === "elderly") {
      setMode("minimum");
      setAge("60");
    } else if (type === "children") {
      setMode("range");
      setMinAge("0");
      setMaxAge("15");
    } else if (type === "residents_by_age") {
      setMode("range");
      setMinAge("16");
      setMaxAge("59");
    }
  }

  async function handlePreview() {
    setLoading(true);
    setError("");
    try {
      const data = await previewReport(request);
      setResult(data);
      setPage(1);
    } catch (err) {
      const message = (err as { response?: { data?: { message?: string } }; message?: string })?.response?.data?.message
        || (err as Error).message || "Không thể tạo báo cáo";
      setError(message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    setError("");
    try {
      const blob = await exportReportCsv(request);
      downloadBlob(blob, `bao-cao-${reportType}-${today}.csv`);
    } catch (err) {
      setError((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Không thể xuất báo cáo");
    } finally {
      setExporting(false);
    }
  }

  async function handleSearchHouseholds() {
    try {
      const rows = await searchReportHouseholds(householdKeyword.trim());
      setHouseholdOptions(rows);
      setSelectedHousehold(rows[0]?.id || "");
      setClassificationMessage(rows.length ? `Tìm thấy ${rows.length} hộ.` : "Không tìm thấy hộ phù hợp.");
    } catch {
      setClassificationMessage("Không thể tìm kiếm hộ gia đình.");
    }
  }

  async function handleSaveClassification() {
    if (!selectedHousehold) {
      setClassificationMessage("Vui lòng tìm và chọn hộ gia đình.");
      return;
    }
    setSavingClassification(true);
    setClassificationMessage("");
    try {
      await saveHouseholdClassification({
        householdId: selectedHousehold,
        classification: newClassification,
        effectiveFrom,
        decisionNumber: decisionNumber.trim() || undefined,
        decisionDate: decisionDate || undefined,
        notes: classificationNotes.trim() || undefined
      });
      setClassificationMessage("Đã lưu phân loại hộ và ghi nhận lịch sử hiệu lực.");
      if (reportType === "household_classification") await handlePreview();
    } catch (err) {
      setClassificationMessage((err as { response?: { data?: { message?: string } } })?.response?.data?.message || "Không thể lưu phân loại hộ.");
    } finally {
      setSavingClassification(false);
    }
  }

  return (
    <div className="reports-page">
      <div className="reports-heading">
        <div>
          <span className="reports-eyebrow">THỐNG KÊ VÀ TỔNG HỢP</span>
          <h1>Báo cáo thống kê</h1>
          <p>Chọn mẫu báo cáo, thiết lập điều kiện và xuất danh sách theo yêu cầu.</p>
        </div>
        <div className="reports-heading-icon"><FileText size={25} /></div>
      </div>

      <section className="reports-template-panel">
        <div className="reports-section-title">
          <div><h2>Mẫu báo cáo</h2><p>Chọn một nội dung cần thống kê</p></div>
        </div>
        <div className="reports-template-grid">
          {reportOptions.map(option => {
            const Icon = option.id === "household_classification" ? House : Users;
            return (
              <button
                type="button"
                key={option.id}
                className={`reports-template-card ${reportType === option.id ? "selected" : ""}`}
                onClick={() => chooseReport(option.id)}
              >
                <span className="reports-template-icon"><Icon size={20} /></span>
                <span className="reports-template-copy">
                  <small>{option.group}</small>
                  <strong>{option.title}</strong>
                  <span>{option.description}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="reports-filter-panel">
        <div className="reports-section-title">
          <div><h2>Điều kiện báo cáo</h2><p>{selectedOption.title}</p></div>
        </div>

        {reportType !== "household_classification" ? (
          <>
            <div className="reports-form-grid">
              <label className="reports-field reports-field-wide">
                <span>Kiểu lọc độ tuổi</span>
                <select value={mode} onChange={event => setMode(event.target.value as typeof mode)}>
                  <option value="range">Độ tuổi từ A đến B tại ngày xác định</option>
                  <option value="exact">Đạt đúng A tuổi tại ngày xác định</option>
                  <option value="minimum">Từ A tuổi trở lên tại ngày xác định</option>
                  <option value="birthday_range">Đạt A tuổi trong khoảng thời gian</option>
                </select>
              </label>
              {mode === "range" && (
                <>
                  <label className="reports-field"><span>Tuổi từ</span><input type="number" min="0" max="120" value={minAge} onChange={event => setMinAge(event.target.value)} /></label>
                  <label className="reports-field"><span>Tuổi đến</span><input type="number" min="0" max="120" value={maxAge} onChange={event => setMaxAge(event.target.value)} /></label>
                </>
              )}
              {(mode === "exact" || mode === "minimum" || mode === "birthday_range") && (
                <label className="reports-field"><span>Độ tuổi</span><input type="number" min="0" max="120" value={age} onChange={event => setAge(event.target.value)} /></label>
              )}
              {mode === "birthday_range" ? (
                <>
                  <label className="reports-field"><span>Từ ngày</span><input type="date" value={startDate} onChange={event => setStartDate(event.target.value)} /></label>
                  <label className="reports-field"><span>Đến ngày</span><input type="date" value={endDate} onChange={event => setEndDate(event.target.value)} /></label>
                </>
              ) : (
                <label className="reports-field"><span>Ngày xác định</span><input type="date" value={asOfDate} onChange={event => setAsOfDate(event.target.value)} /></label>
              )}
              <label className="reports-field"><span>Thôn / khu vực</span><input value={hamlet} onChange={event => setHamlet(event.target.value)} placeholder="Tất cả các thôn" /></label>
            </div>
            <p className="reports-hint"><CalendarDays size={15} /> Tuổi được tính theo ngày, tháng, năm sinh tại ngày thống kê, không lấy năm hiện tại trừ năm sinh.</p>
          </>
        ) : (
          <div className="reports-form-grid">
            <label className="reports-field"><span>Phân loại hộ</span>
              <select value={classification} onChange={event => setClassification(event.target.value)}>
                <option value="all">Tất cả phân loại</option>
                <option value="poor">Hộ nghèo</option>
                <option value="near_poor">Hộ cận nghèo</option>
                <option value="average">Hộ trung bình</option>
                <option value="other">Khác</option>
              </select>
            </label>
            <label className="reports-field"><span>Ngày thống kê</span><input type="date" value={asOfDate} onChange={event => setAsOfDate(event.target.value)} /></label>
            <label className="reports-field"><span>Thôn / khu vực</span><input value={hamlet} onChange={event => setHamlet(event.target.value)} placeholder="Tất cả các thôn" /></label>
          </div>
        )}

        <div className="reports-filter-actions">
          <button type="button" className="reports-btn reports-btn-primary" onClick={handlePreview} disabled={loading}>
            {loading ? <RefreshCw size={16} className="reports-spin" /> : <Search size={16} />}
            {loading ? "Đang tổng hợp..." : "Xem kết quả"}
          </button>
          <button type="button" className="reports-btn reports-btn-secondary" onClick={() => { setResult(null); setError(""); }}>
            Làm mới kết quả
          </button>
        </div>
        {error && <div className="reports-alert error">{error}</div>}
      </section>

      {reportType === "household_classification" && canManageClassifications && (
        <section className="reports-classification-panel">
          <div className="reports-section-title"><div><h2>Cập nhật phân loại hộ</h2><p>Ghi nhận theo quyết định và lưu lịch sử phân loại qua từng năm.</p></div></div>
          <div className="reports-form-grid">
            <label className="reports-field reports-field-wide"><span>Tìm hộ theo mã hộ hoặc địa chỉ</span>
              <div className="reports-inline-search"><input value={householdKeyword} onChange={event => setHouseholdKeyword(event.target.value)} placeholder="Nhập mã hộ hoặc địa chỉ..." onKeyDown={event => { if (event.key === "Enter") void handleSearchHouseholds(); }} /><button type="button" onClick={handleSearchHouseholds}><Search size={16} /> Tìm hộ</button></div>
            </label>
            <label className="reports-field reports-field-wide"><span>Hộ gia đình</span>
              <select value={selectedHousehold} onChange={event => setSelectedHousehold(event.target.value)}>
                <option value="">Chọn hộ gia đình</option>
                {householdOptions.map(household => <option key={household.id} value={household.id}>{household.householdCode} — {household.address}{household.hamlet ? ` (${household.hamlet})` : ""}</option>)}
              </select>
            </label>
            <label className="reports-field"><span>Phân loại</span><select value={newClassification} onChange={event => setNewClassification(event.target.value)}>{Object.entries(classificationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label className="reports-field"><span>Ngày bắt đầu hiệu lực</span><input type="date" value={effectiveFrom} onChange={event => setEffectiveFrom(event.target.value)} /></label>
            <label className="reports-field"><span>Số quyết định</span><input value={decisionNumber} onChange={event => setDecisionNumber(event.target.value)} placeholder="Số văn bản / quyết định" /></label>
            <label className="reports-field"><span>Ngày quyết định</span><input type="date" value={decisionDate} onChange={event => setDecisionDate(event.target.value)} /></label>
            <label className="reports-field reports-field-wide"><span>Ghi chú</span><input value={classificationNotes} onChange={event => setClassificationNotes(event.target.value)} placeholder="Thông tin bổ sung (nếu có)" /></label>
          </div>
          <div className="reports-filter-actions"><button type="button" className="reports-btn reports-btn-primary" onClick={handleSaveClassification} disabled={savingClassification}><Save size={16} />{savingClassification ? "Đang lưu..." : "Lưu phân loại hộ"}</button></div>
          {classificationMessage && <div className="reports-alert">{classificationMessage}</div>}
        </section>
      )}

      {result && (
        <section className="reports-result-panel">
          <div className="reports-result-heading">
            <div><span className="reports-eyebrow">KẾT QUẢ TỔNG HỢP</span><h2>{result.title}</h2><p>Ngày thống kê: {result.asOfDate}</p></div>
            <div className="reports-result-actions">
              <button type="button" className="reports-btn reports-btn-secondary" onClick={() => window.print()}><Printer size={16} /> In / PDF</button>
              <button type="button" className="reports-btn reports-btn-primary" onClick={handleExport} disabled={exporting}><Download size={16} />{exporting ? "Đang xuất..." : "Xuất Excel (CSV)"}</button>
            </div>
          </div>
          <div className="reports-result-summary"><div><span>Tổng số bản ghi</span><strong>{result.total.toLocaleString("vi-VN")}</strong></div><div><span>Số dòng mỗi trang</span><strong>{pageSize}</strong></div><div><span>Định dạng xuất</span><strong><FileSpreadsheet size={17} /> CSV / Excel</strong></div></div>
          {result.total === 0 ? <div className="reports-empty">Không có dữ liệu phù hợp với điều kiện lọc.</div> : (
            <>
              <div className="reports-table-wrap"><table className="reports-table"><thead><tr>{result.columns.map(column => <th key={column.key}>{column.label}</th>)}</tr></thead><tbody>{visibleRows.map((row, index) => <tr key={`${String(row.residentCode || row.householdCode || index)}-${index}`}>{result.columns.map(column => <td key={column.key}>{formatCell(row[column.key], column.key)}</td>)}</tr>)}</tbody></table></div>
              <div className="reports-pagination"><span>Hiển thị {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, result.total)} / {result.total.toLocaleString("vi-VN")}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage(value => value - 1)}>Trước</button><strong>{page}/{pageCount}</strong><button type="button" disabled={page >= pageCount} onClick={() => setPage(value => value + 1)}>Sau</button></div></div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
