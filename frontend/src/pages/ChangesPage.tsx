import { useCallback, useEffect, useState } from "react";
import {
  getHouseholdChanges,
  getHouseholdChangeById,
  type HouseholdChange
} from "../services/household-change.service";
import "./changes.css";

const TYPE_LABELS: Record<string, string> = {
  birth: "Khai sinh",
  death: "Khai tử",
  move_in: "Chuyển đến",
  move_out: "Chuyển đi",
  household_split: "Tách hộ",
  household_merge: "Nhập hộ",
  household_transfer: "Chuyển hộ",
  head_change: "Thay đổi chủ hộ",
  info_update: "Cập nhật thông tin",
  household_created: "Tạo hộ gia đình",
  household_archived: "Lưu trữ hộ gia đình",
  profile_created: "Tạo hồ sơ nhân khẩu",
  profile_archived: "Lưu trữ hồ sơ nhân khẩu",
  profile_restored: "Khôi phục hồ sơ nhân khẩu"
};

const FIELD_LABELS: Record<string, string> = {
  fullName: "Họ và tên",
  residentCode: "Mã nhân khẩu",
  birthDate: "Ngày sinh",
  gender: "Giới tính",
  nationalId: "Số CCCD",
  nationalIdIssueDate: "Ngày cấp CCCD",
  nationalIdIssuePlace: "Nơi cấp CCCD",
  placeOfOrigin: "Quê quán",
  placeOfBirth: "Nơi sinh",
  permanentAddress: "Địa chỉ thường trú",
  temporaryAddress: "Địa chỉ tạm trú",
  ethnicity: "Dân tộc",
  nationality: "Quốc tịch",
  religion: "Tôn giáo",
  occupation: "Nghề nghiệp",
  workplace: "Nơi làm việc",
  phone: "Số điện thoại",
  email: "Email",
  maritalStatus: "Tình trạng hôn nhân",
  notes: "Ghi chú",
  householdId: "Mã hộ",
  householdCode: "Mã hộ gia đình",
  address: "Địa chỉ",
  hamlet: "Thôn",
  householdType: "Loại hộ",
  relationship: "Quan hệ với chủ hộ",
  isHead: "Chủ hộ",
  endDate: "Ngày kết thúc",
  residentStatus: "Trạng thái nhân khẩu",
  status: "Trạng thái",
  headName: "Chủ hộ",
  newHouseholdCode: "Mã hộ mới",
  newHouseholdAddress: "Địa chỉ hộ mới",
  sourceHouseholdCode: "Mã hộ nguồn",
  sourceAddress: "Địa chỉ hộ nguồn",
  memberCount: "Số thành viên trước biến động",
  sourceMemberCount: "Số thành viên hộ nguồn",
  totalMemberCount: "Tổng thành viên sau nhập hộ",
  remainingMemberCount: "Số thành viên còn lại ở hộ cũ",
  sourceHouseholdArchived: "Hộ nguồn đã lưu trữ",
  relationshipReviewRequired: "Cần rà soát quan hệ thành viên",
  previousHeadName: "Chủ hộ cũ",
  newHeadName: "Chủ hộ mới",
  headMemberId: "Mã thành viên chủ hộ",
  headResidentId: "Mã nhân khẩu chủ hộ",
  archivedAt: "Thời điểm lưu trữ"
};

const VALUE_LABELS: Record<string, Record<string, string>> = {
  gender: { male: "Nam", female: "Nữ", other: "Khác" },
  maritalStatus: {
    single: "Độc thân",
    married: "Đã kết hôn",
    divorced: "Đã ly hôn",
    widowed: "Góa",
    other: "Khác"
  },
  status: {
    active: "Đang cư trú",
    deceased: "Đã mất",
    moved_out: "Đã chuyển đi",
    archived: "Đã lưu trữ",
    separated: "Đã tách"
  },
  residentStatus: {
    active: "Đang cư trú",
    deceased: "Đã mất",
    moved_out: "Đã chuyển đi"
  },
  householdType: {
    multi_generation: "Gia đình nhiều thế hệ",
    nuclear_family: "Gia đình hạt nhân",
    extended_family: "Gia đình đông người",
    single_parent: "Hộ đơn thân",
    elderly_single: "Người cao tuổi neo đơn",
    orphan_guardian: "Hộ nuôi trẻ mồ côi"
  }
};

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("vi-VN").format(date);
}

function formatValue(key: string, value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (Array.isArray(value)) {
    if (key === "movedMembers") {
      return value.map(item => {
        if (item && typeof item === "object" && "fullName" in item) {
          return String((item as { fullName?: unknown }).fullName || "");
        }
        return "";
      }).filter(Boolean).join(", ") || "—";
    }
    return value.map(item => String(item)).join(", ");
  }
  if (typeof value === "object") return JSON.stringify(value);
  if (
    key.toLowerCase().includes("date") ||
    key.endsWith("At") ||
    key === "effectiveDate"
  ) {
    return formatDate(String(value));
  }
  return VALUE_LABELS[key]?.[String(value)] || String(value);
}

function ValueSection({
  title,
  values
}: {
  title: string;
  values?: Record<string, unknown> | null;
}) {
  const entries = Object.entries(values || {}).filter(
    ([key]) => ![
      "source",
      "action",
      "householdChangeRecorded",
      "newHouseholdId",
      "sourceHouseholdId"
    ].includes(key)
  );
  return (
    <section className="changes-detail-section">
      <h4>{title}</h4>
      {entries.length === 0 ? (
        <span className="changes-empty-value">Không có thông tin</span>
      ) : (
        <div className="changes-value-list">
          {entries.map(([key, value]) => (
            <div className="changes-value-row" key={key}>
              <span>{FIELD_LABELS[key] || key}</span>
              <strong>{formatValue(key, value)}</strong>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

export default function ChangesPage() {
  const [items, setItems] = useState<HouseholdChange[]>([]);
  const [selected, setSelected] = useState<HouseholdChange | null>(null);
  const [search, setSearch] = useState("");
  const [changeType, setChangeType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");

  const loadChanges = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await getHouseholdChanges({
        page,
        limit,
        search: search.trim() || undefined,
        changeType: changeType || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined
      });
      setItems(result.data);
      setTotal(result.pagination.total);
      setTotalPages(Math.max(1, result.pagination.totalPages || 1));
    } catch (err: any) {
      setError(err.response?.data?.message || "Không thể tải lịch sử biến động dân cư.");
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, changeType, dateFrom, dateTo]);

  useEffect(() => {
    const timer = window.setTimeout(() => void loadChanges(), 250);
    return () => window.clearTimeout(timer);
  }, [loadChanges]);

  async function openDetail(id: string) {
    setDetailLoading(true);
    setSelected(null);
    try {
      setSelected(await getHouseholdChangeById(id));
    } catch (err: any) {
      setError(err.response?.data?.message || "Không thể tải chi tiết biến động.");
    } finally {
      setDetailLoading(false);
    }
  }

  const resetFilters = () => {
    setSearch("");
    setChangeType("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  return (
    <div className="changes-page">
      <div className="changes-header">
        <div>
          <h2>Lịch sử biến động dân cư</h2>
          <p>Các biến động được hệ thống tự động ghi nhận từ nghiệp vụ nhân khẩu và hộ gia đình.</p>
        </div>
        <button className="changes-reload-btn" onClick={() => void loadChanges()} disabled={loading}>
          ↻ Làm mới
        </button>
      </div>

      {error && (
        <div className="changes-alert changes-alert-error" role="alert">
          {error}
          <button type="button" onClick={() => setError("")}>×</button>
        </div>
      )}

      <div className="changes-filter">
        <div className="changes-filter-search">
          <label>Tìm kiếm</label>
          <input value={search} onChange={event => { setSearch(event.target.value); setPage(1); }}
            placeholder="Tên nhân khẩu, mã nhân khẩu, mã hộ, số văn bản..." />
        </div>
        <div>
          <label>Loại biến động</label>
          <select value={changeType} onChange={event => { setChangeType(event.target.value); setPage(1); }}>
            <option value="">Tất cả biến động</option>
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option value={value} key={value}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label>Từ ngày</label>
          <input type="date" value={dateFrom} onChange={event => { setDateFrom(event.target.value); setPage(1); }} />
        </div>
        <div>
          <label>Đến ngày</label>
          <input type="date" value={dateTo} onChange={event => { setDateTo(event.target.value); setPage(1); }} />
        </div>
        <button className="changes-secondary-btn" onClick={resetFilters}>Xóa bộ lọc</button>
      </div>

      <div className="changes-table-card">
        <div className="changes-table-toolbar">
          <span>Tổng số <strong>{total.toLocaleString("vi-VN")}</strong> biến động</span>
          <div>
            <label htmlFor="changes-limit">Hiển thị</label>
            <select id="changes-limit" value={limit} onChange={event => { setLimit(Number(event.target.value)); setPage(1); }}>
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={30}>30</option>
              <option value={50}>50</option>
            </select>
            <span>bản ghi</span>
          </div>
        </div>
        <div className="changes-table-wrapper">
          <table className="changes-table">
            <thead>
              <tr>
                <th>Ngày phát sinh</th>
                <th>Loại biến động</th>
                <th>Nhân khẩu</th>
                <th>Hộ gia đình</th>
                <th>Số văn bản</th>
                <th>Người thực hiện</th>
                <th>Ngày ghi nhận</th>
                <th>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="changes-table-message">Đang tải dữ liệu...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={8} className="changes-table-message">Chưa có biến động nào được ghi nhận.</td></tr>
              ) : items.map(item => (
                <tr key={item.id}>
                  <td>{formatDate(item.effectiveDate)}</td>
                  <td><span className="changes-type-label">{TYPE_LABELS[item.changeType] || item.changeType}</span></td>
                  <td>
                    <div className="changes-person">
                      <strong>{item.resident?.fullName || "Biến động cấp hộ"}</strong>
                      <small>{item.resident?.residentCode || "—"}</small>
                    </div>
                  </td>
                  <td>
                    <div className="changes-household">
                      <strong>{item.household?.householdCode || "—"}</strong>
                      <small>{item.household?.address || "—"}</small>
                    </div>
                  </td>
                  <td>{item.documentNumber || "—"}</td>
                  <td>{item.createdByName || "—"}</td>
                  <td>{formatDate(item.createdAt)}</td>
                  <td>
                    <button className="changes-view-btn" onClick={() => void openDetail(item.id)}>Chi tiết</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="changes-pagination">
          <span>Trang {page}/{totalPages}</span>
          <div>
            <button disabled={page <= 1 || loading} onClick={() => setPage(value => value - 1)}>Trước</button>
            <button disabled={page >= totalPages || loading} onClick={() => setPage(value => value + 1)}>Sau</button>
          </div>
        </div>
      </div>

      {(selected || detailLoading) && (
        <div className="changes-modal-overlay" onMouseDown={event => {
          if (event.target === event.currentTarget) setSelected(null);
        }}>
          <div className="changes-modal changes-detail-modal">
            <div className="changes-modal-header">
              <div>
                <h3>Chi tiết biến động dân cư</h3>
                <p>Thông tin được lưu tự động từ nghiệp vụ hệ thống</p>
              </div>
              <button type="button" onClick={() => setSelected(null)}>×</button>
            </div>
            <div className="changes-detail-body">
              {detailLoading ? <p>Đang tải thông tin...</p> : selected && (
                <>
                  <div className="changes-detail-overview">
                    <div><span>Loại biến động</span><strong>{TYPE_LABELS[selected.changeType] || selected.changeType}</strong></div>
                    <div><span>Ngày phát sinh</span><strong>{formatDate(selected.effectiveDate)}</strong></div>
                    <div><span>Nhân khẩu</span><strong>{selected.resident?.fullName || "Không áp dụng"}</strong></div>
                    <div><span>Hộ gia đình</span><strong>{selected.household?.householdCode || "—"}</strong></div>
                    <div><span>Số văn bản</span><strong>{selected.documentNumber || "—"}</strong></div>
                    <div><span>Ngày văn bản</span><strong>{formatDate(selected.documentDate)}</strong></div>
                    <div><span>Người thực hiện</span><strong>{selected.createdByName || "—"}</strong></div>
                  </div>
                  <ValueSection title="Thông tin trước biến động" values={selected.previousValue} />
                  <ValueSection title="Thông tin sau biến động" values={selected.newValue} />
                  <ValueSection title="Thông tin bổ sung" values={selected.details} />
                  {selected.notes && (
                    <section className="changes-detail-section">
                      <h4>Ghi chú</h4>
                      <p>{selected.notes}</p>
                    </section>
                  )}
                </>
              )}
            </div>
            <div className="changes-modal-footer">
              <button className="changes-secondary-btn" onClick={() => setSelected(null)}>Đóng</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
