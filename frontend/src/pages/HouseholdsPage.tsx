
import { useCallback, useEffect, useState } from "react";
import {
  type Household,
  type HouseholdMember,
  type HouseholdPayload,
  getHouseholds,
  getHouseholdById,
  createHousehold,
  updateHousehold,
  addHouseholdMember,
  updateHouseholdMemberRelationship,
  removeHouseholdMember,
  changeHouseholdHead,
  searchResidents,
  registerBirth,
  splitHousehold,
  mergeHousehold,
  exportHouseholdsExcel,
  type ResidentLookupItem
} from "../services/household.service";

import "./HouseholdsPage.css";
import { Download } from "lucide-react";

function todayInputDate(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

const TYPE_LABELS: Record<string, string> = {
  multi_generation: "Gia đình nhiều thế hệ",
  nuclear_family: "Gia đình hạt nhân",
  extended_family: "Gia đình đông người",
  single_parent: "Hộ đơn thân",
  elderly_single: "Người cao tuổi neo đơn",
  orphan_guardian: "Hộ nuôi trẻ mồ côi"
};

const RELATIONSHIPS = [
  "Chủ hộ",
  "Vợ",
  "Chồng",
  "Con trai",
  "Con gái",
  "Cha",
  "Mẹ",
  "Ông",
  "Bà",
  "Cháu",
  "Anh",
  "Chị",
  "Em",
  "Khác"
];

const STATUS_LABELS: Record<string, string> = {
  active: "Đang hoạt động",
  separated: "Đã tách hộ",
  archived: "Đã lưu trữ"
};

const emptyForm: HouseholdPayload = {
  householdCode: "",
  address: "",
  hamlet: "Lạc Điền",
  householdType: "",
  notes: ""
};

export default function HouseholdsPage() {
  const [exporting, setExporting] = useState(false);
  const [households, setHouseholds] = useState<Household[]>([]);
  const [selected, setSelected] = useState<Household | null>(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editingRelationshipId, setEditingRelationshipId] =
    useState<string | null>(null);

  const [relationshipDraft, setRelationshipDraft] = useState("");

  const [pageError, setPageError] = useState("");
  const [error, setError] = useState("");
  const [errorForm, setErrorForm] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [householdType, setHouseholdType] = useState("");

  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<HouseholdPayload>(emptyForm);

  const [showMemberForm, setShowMemberForm] = useState(false);
  const [showBirthForm, setShowBirthForm] = useState(false);
  const [showSplitForm, setShowSplitForm] = useState(false);
  const [showMergeForm, setShowMergeForm] = useState(false);
  const [mergeCandidates, setMergeCandidates] = useState<Household[]>([]);
  const [splitForm, setSplitForm] = useState({
    address: "",
    hamlet: "Lạc Điền",
    householdType: "",
    memberIds: [] as string[],
    newHeadMemberId: "",
    replacementHeadMemberId: "",
    effectiveDate: todayInputDate(),
    notes: ""
  });
  const [mergeForm, setMergeForm] = useState({
    sourceHouseholdId: "",
    effectiveDate: todayInputDate(),
    notes: ""
  });
  const [endingMember, setEndingMember] = useState<HouseholdMember | null>(null);
  const [endForm, setEndForm] = useState({
    effectiveDate: todayInputDate(),
    changeType: "move_out" as "move_out" | "death",
    documentNumber: "",
    documentDate: "",
    notes: ""
  });
  const [birthForm, setBirthForm] = useState({
    fullName: "",
    birthDate: todayInputDate(),
    gender: "",
    relationship: "Con",
    documentNumber: "",
    documentDate: "",
    notes: ""
  });

  const [residentSearch, setResidentSearch] = useState("");
  const [residentResults, setResidentResults] = useState<ResidentLookupItem[]>([]);
  const [selectedResident, setSelectedResident] =
    useState<ResidentLookupItem | null>(null);
  const [residentSearching, setResidentSearching] = useState(false);
  const [memberForm, setMemberForm] = useState({
    residentId: "",
    relationship: "",
    startDate: todayInputDate(),
    isHead: false,
    notes: ""
  });

  const loadHouseholds = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const result = await getHouseholds({
        page,
        limit,
        search: search.trim() || undefined,
        status: status || undefined,
        householdType: householdType || undefined
      });
      setHouseholds(result.data);
      setTotal(result.pagination.total);
      setTotalPages(result.pagination.totalPages || 1);
    } catch (err: any) {
      console.error(err);
      setError(
        err.response?.data?.message ||
        "Không thể tải danh sách hộ gia đình."
      );
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, status, householdType]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadHouseholds();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadHouseholds]);

  useEffect(() => {
    if (!showMemberForm || selectedResident) {
      return;
    }

    const keyword = residentSearch.trim();

    if (keyword.length < 2) {
      setResidentResults([]);
      return;
    }

    let cancelled = false;

    const timer = setTimeout(async () => {
      try {
        setResidentSearching(true);

        const results = await searchResidents(keyword);

        if (!cancelled) {
          setResidentResults(results);
        }
      } catch (err) {
        console.error("Lỗi tìm kiếm nhân khẩu:", err);

        if (!cancelled) {
          setResidentResults([]);
        }
      } finally {
        if (!cancelled) {
          setResidentSearching(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [residentSearch, showMemberForm, selectedResident]);

  async function openDetail(id: string): Promise<Household | null> {
    try {
      setDetailLoading(true);
      setError("");

      const data = await getHouseholdById(id);
      setSelected(data);

      return data;
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        "Không thể tải thông tin hộ gia đình."
      );

      return null;
    } finally {
      setDetailLoading(false);
    }
  }

  function openCreateForm() {
    setEditing(false);
    setForm(emptyForm);
    setShowForm(true);
  }

  function startEditRelationship(member: HouseholdMember) {
    setEditingRelationshipId(member.id);
    setRelationshipDraft(member.relationship || "");
    setError("");
  }

  async function handleSaveRelationship(member: HouseholdMember) {
    if (!selected || !relationshipDraft.trim()) {
      setError("Vui lòng chọn quan hệ.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      await updateHouseholdMemberRelationship(
        selected.id,
        member.id,
        relationshipDraft
      );

      await openDetail(selected.id);

      setEditingRelationshipId(null);
      setRelationshipDraft("");
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        "Không thể cập nhật quan hệ."
      );
    } finally {
      setSaving(false);
    }
  }

  function openEditForm(household: Household) {
    setEditing(true);
    setForm({
      householdCode: household.householdCode || "",
      address: household.address || "",
      hamlet: household.hamlet || "",
      householdType: household.householdType || "",
      notes: household.notes || "",
      status: household.status
    });
    setShowForm(true);
  }

  async function handleSaveHousehold(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!form.householdCode?.trim()) {
      setErrorForm("Vui lòng nhập mã hộ gia đình.");
      return;
    }

    if (!form.address.trim()) {
      setErrorForm("Vui lòng nhập địa chỉ hộ gia đình.");
      return;
    }

    const payload: HouseholdPayload = {
      ...form,
      householdCode: form.householdCode.trim(),
      address: form.address.trim(),
      hamlet: form.hamlet?.trim() || undefined,
      householdType: form.householdType || undefined,
      notes: form.notes?.trim() || undefined
    };

    try {
      setSaving(true);
      setErrorForm("");

      if (editing && selected) {
        await updateHousehold(selected.id, payload);
        await openDetail(selected.id);
      } else {
        const created = await createHousehold(payload);
        await openDetail(created.id);
      }

      setShowForm(false);
      await loadHouseholds();
    } catch (err: any) {
      setErrorForm(
        err.response?.data?.message ||
        "Không thể lưu thông tin hộ gia đình."
      );
    } finally {
      setSaving(false);
    }
  }

  function selectResident(resident: ResidentLookupItem) {
    setSelectedResident(resident);
    setResidentSearch(resident.fullName);
    setResidentResults([]);

    setMemberForm(previous => ({
      ...previous,
      residentId: resident.id
    }));
  }

  function resetResidentSelection() {
    setSelectedResident(null);
    setResidentSearch("");
    setResidentResults([]);
    setErrorForm("");

    setMemberForm(previous => ({
      ...previous,
      residentId: ""
    }));
  }

  async function handleAddMember(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!selected) return;

    if (!selectedResident) {
      setErrorForm("Vui lòng tìm và chọn nhân khẩu.");
      return;
    }

    if (!memberForm.relationship.trim()) {
      setErrorForm("Vui lòng nhập quan hệ với chủ hộ.");
      return;
    }

    try {
      setSaving(true);
      setErrorForm("");

      await addHouseholdMember(selected.id, {
        ...memberForm,
        residentId: selectedResident.id
      });

      await openDetail(selected.id);
      await loadHouseholds();

      setShowMemberForm(false);
      setMemberForm({
        residentId: "",
        relationship: "",
        startDate: todayInputDate(),
        isHead: false,
        notes: ""
      });
    } catch (err: any) {
      setErrorForm(
        err.response?.data?.message ||
        "Không thể thêm thành viên."
      );
    } finally {
      setSaving(false);
    }
  }

  function openEndMemberForm(
    member: HouseholdMember,
    changeType: "move_out" | "death"
  ) {
    if (!selected) return;
    if (member.isHead) {
      setError("Vui lòng chuyển quyền chủ hộ cho thành viên khác trước khi kết thúc tư cách thành viên hoặc ghi nhận khai tử.");
      return;
    }
    setError("");
    setEndingMember(member);
    setEndForm({
      effectiveDate: todayInputDate(),
      changeType,
      documentNumber: "",
      documentDate: "",
      notes: ""
    });
  }

  async function handleEndMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !endingMember) return;
    try {
      setSaving(true);
      setError("");
      await removeHouseholdMember(selected.id, endingMember.id, {
        ...endForm,
        documentNumber: endForm.documentNumber || undefined,
        documentDate: endForm.documentDate || undefined,
        notes: endForm.notes || undefined
      });
      setEndingMember(null);
      await openDetail(selected.id);
      await loadHouseholds();
    } catch (err: any) {
      setError(err.response?.data?.message || "Không thể cập nhật tư cách thành viên.");
    } finally {
      setSaving(false);
    }
  }

  function openSplitForm() {
    if (!selected) return;
    setSplitForm({
      address: selected.address,
      hamlet: selected.hamlet || "Lạc Điền",
      householdType: selected.householdType || "",
      memberIds: [],
      newHeadMemberId: "",
      replacementHeadMemberId: "",
      effectiveDate: todayInputDate(),
      notes: ""
    });
    setShowSplitForm(true);
  }

  async function openMergeForm() {
    if (!selected) return;
    try {
      setError("");
      const result = await getHouseholds({ page: 1, limit: 100, status: "active" });
      setMergeCandidates(result.data.filter(item => item.id !== selected.id));
      setMergeForm({
        sourceHouseholdId: "",
        effectiveDate: todayInputDate(),
        notes: ""
      });
      setShowMergeForm(true);
    } catch (err: any) {
      setError(err.response?.data?.message || "Không thể tải danh sách hộ để nhập.");
    }
  }

  async function handleSplitHousehold(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    try {
      setSaving(true);
      setError("");
      const result = await splitHousehold(selected.id, {
        ...splitForm,
        householdType: splitForm.householdType || undefined,
        replacementHeadMemberId: splitForm.replacementHeadMemberId || undefined,
        notes: splitForm.notes || undefined
      });
      setShowSplitForm(false);
      await loadHouseholds();
      if (result?.household?.id) await openDetail(result.household.id);
      else await openDetail(selected.id);
    } catch (err: any) {
      setError(err.response?.data?.message || "Không thể tách hộ gia đình.");
    } finally {
      setSaving(false);
    }
  }

  async function handleMergeHousehold(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    try {
      setSaving(true);
      setErrorForm("");
      await mergeHousehold(selected.id, {
        ...mergeForm,
        notes: mergeForm.notes || undefined
      });
      setShowMergeForm(false);
      await loadHouseholds();
      await openDetail(selected.id);
    } catch (err: any) {
      setErrorForm(err.response?.data?.message || "Không thể nhập hộ gia đình.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRegisterBirth(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    try {
      setSaving(true);
      setError("");
      await registerBirth(selected.id, {
        ...birthForm,
        gender: birthForm.gender || undefined,
        documentNumber: birthForm.documentNumber || undefined,
        documentDate: birthForm.documentDate || undefined,
        notes: birthForm.notes || undefined,
        effectiveDate: birthForm.birthDate
      });
      setShowBirthForm(false);
      setBirthForm({
        fullName: "",
        birthDate: todayInputDate(),
        gender: "",
        relationship: "Con",
        documentNumber: "",
        documentDate: "",
        notes: ""
      });
      await openDetail(selected.id);
      await loadHouseholds();
    } catch (err: any) {
      setError(err.response?.data?.message || "Không thể ghi nhận khai sinh.");
    } finally {
      setSaving(false);
    }
  }

  async function handleChangeHead(member: HouseholdMember) {
    if (!selected) return;

    if (!window.confirm(
      `Chuyển ${member.resident?.fullName || "thành viên này"} thành chủ hộ?`
    )) {
      return;
    }

    try {
      setError("");

      await changeHouseholdHead(selected.id, member.id);

      await openDetail(selected.id);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        "Không thể chuyển chủ hộ."
      );
    }
  }

  async function handleExportExcel() {
    try {
      setExporting(true);
      await exportHouseholdsExcel();
    } catch (err: any) {
      setPageError(err.response?.data?.message || "Không thể xuất danh sách hộ dân ra Excel.");
    } finally {
      setExporting(false);
    }
  }

  function updateForm<K extends keyof HouseholdPayload>(
    key: K,
    value: HouseholdPayload[K]
  ) {
    setForm(previous => ({
      ...previous,
      [key]: value
    }));
  }

  return (
    <div className="households-page">
      <div className="households-header">
        <div>
          <h1>Quản lý hộ gia đình</h1>
          <p>Quản lý thông tin hộ và các thành viên trong hộ.</p>
        </div>

        <div className="household-header-actions">
          <button className="household-export-btn" onClick={handleExportExcel} disabled={exporting}>
            <Download size={17} /> {exporting ? "Đang xuất..." : "Xuất Excel"}
          </button>
          <button
            className="household-primary-btn"
            onClick={openCreateForm}
          >
            <span>＋</span> Thêm hộ gia đình
          </button>
        </div>
      </div>

      {pageError && (
        <div className="household-error">
          {pageError}
          <button onClick={() => setPageError("")}>×</button>
        </div>
      )}

      <div className="household-summary">
        <div className="household-summary-card">
          <span>Tổng số hộ</span>
          <strong>{total.toLocaleString("vi-VN")}</strong>
        </div>

        <div className="household-summary-card">
          <span>Số hộ đang hiển thị</span>
          <strong>{(households || []).length}</strong>
        </div>
      </div>

      <div className="household-toolbar">
        <input
          type="search"
          placeholder="Tìm mã hộ, địa chỉ, thôn..."
          value={search}
          onChange={event => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />

        <select
          value={status}
          onChange={event => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="active">Đang hoạt động</option>
          <option value="separated">Đã tách hộ</option>
        </select>

        <select
          value={householdType}
          onChange={event => {
            setHouseholdType(event.target.value);
            setPage(1);
          }}
        >
          <option value="">Tất cả loại hộ</option>
          {Object.entries(TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>

        <button
          className="household-refresh-btn"
          onClick={loadHouseholds}
          disabled={loading}
        >
          ↻ Làm mới
        </button>
      </div>

      <div className="household-table-container">
        <table className="household-table">
          <thead>
            <tr>
              <th>Mã hộ</th>
              <th>Địa chỉ</th>
              <th>Loại hộ</th>
              <th>Nhân khẩu</th>
              <th>Trạng thái</th>
              <th>Thao tác</th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="household-empty">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : (households || []).length === 0 ? (
              <tr>
                <td colSpan={6} className="household-empty">
                  Không tìm thấy hộ gia đình.
                </td>
              </tr>
            ) : (
              households.map(household => (
                <tr key={household.id}>
                  <td className="household-code">
                    {household.householdCode}
                  </td>

                  <td>
                    <strong>{household.address}</strong>
                    <small>{household.hamlet || "Chưa cập nhật thôn"}</small>
                  </td>

                  <td>
                    {TYPE_LABELS[household.householdType || ""] ||
                      household.householdType ||
                      "Chưa phân loại"}
                  </td>

                  <td>
                    <span className="household-member-count">
                      {household.memberCount ?? 0} người
                    </span>
                  </td>

                  <td>
                    <span className={`household-status ${household.status}`}>
                      {STATUS_LABELS[household.status] || household.status}
                    </span>
                  </td>

                  <td>
                    <div className="household-actions">
                      <button onClick={() => openDetail(household.id)}>
                        Chi tiết
                      </button>
                      <button
                        onClick={async () => {
                          const detail = await openDetail(household.id);

                          if (detail) {
                            openEditForm(detail);
                          }
                        }}
                      >
                        Sửa
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="household-pagination">
        <span>
          Hiển thị {(households || []).length} / {total} hộ gia đình
        </span>

        <div>
          <button
            disabled={page <= 1 || loading}
            onClick={() => setPage(value => value - 1)}
          >
            Trước
          </button>

          <span>Trang {page} / {totalPages}</span>

          <button
            disabled={page >= totalPages || loading}
            onClick={() => setPage(value => value + 1)}
          >
            Sau
          </button>
        </div>
      </div>

      {/* FORM TẠO / SỬA HỘ */}
      {showForm && (
        <div className="household-modal-overlay">
          <form
            className="household-modal"
            onSubmit={handleSaveHousehold}
          >
            <div className="household-modal-header">
              <h2>{editing ? "Cập nhật hộ gia đình" : "Thêm hộ gia đình"}</h2>
              <button type="button" onClick={() => setShowForm(false)}>×</button>
            </div>

            {errorForm && (
              <div className="alert alert-error" role="alert">
                {errorForm}
              </div>
            )}

            <label>Mã hộ gia đình *</label>
            <input
              required
              value={form.householdCode || ""}
              onChange={event => updateForm("householdCode", event.target.value)}
              placeholder="Nhập mã hộ gia đình"
              autoComplete="off"
            />

            <label>Địa chỉ hộ gia đình *</label>
            <input
              required
              value={form.address}
              onChange={event => updateForm("address", event.target.value)}
              placeholder="Ví dụ: Tổ 1, thôn Lạc Điền"
            />

            <label>Thôn</label>
            <input
              value={form.hamlet || ""}
              onChange={event => updateForm("hamlet", event.target.value)}
            />

            <label>Loại hộ</label>
            <select
              value={form.householdType || ""}
              onChange={event => updateForm("householdType", event.target.value)}
            >
              <option value="">Chưa phân loại</option>
              {Object.entries(TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>

            {editing && (
              <>
                <label>Trạng thái</label>
                <select
                  value={form.status || "active"}
                  onChange={event => updateForm("status", event.target.value)}
                >
                  <option value="active">Đang hoạt động</option>
                  <option value="inactive">Ngừng hoạt động</option>
                </select>
              </>
            )}

            <label>Ghi chú</label>
            <textarea
              rows={3}
              value={form.notes || ""}
              onChange={event => updateForm("notes", event.target.value)}
            />

            <div className="household-modal-actions">
              <button
                type="button"
                className="household-cancel-btn"
                onClick={() => setShowForm(false)}
              >
                Hủy
              </button>

              <button
                type="submit"
                className="household-primary-btn"
                disabled={saving}
              >
                {saving ? "Đang lưu..." : "Lưu thông tin"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* CHI TIẾT HỘ */}
      {(selected || detailLoading) && !showForm && (
        <div className="household-modal-overlay">
          <div className="household-modal household-detail-modal">
            <div className="household-modal-header">
              <h2>Thông tin hộ gia đình</h2>
              <button onClick={() => {
                setSelected(null);
                setError("");
              }}>
                ×
              </button>
            </div>

            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            {detailLoading ? (
              <p>Đang tải thông tin...</p>
            ) : selected && (
              <>
                <div className="household-detail-info">
                  <div>
                    <span>Mã hộ</span>
                    <strong>{selected.householdCode}</strong>
                  </div>
                  <div>
                    <span>Địa chỉ</span>
                    <strong>{selected.address}</strong>
                  </div>
                  <div>
                    <span>Thôn</span>
                    <strong>{selected.hamlet || "Chưa cập nhật"}</strong>
                  </div>
                  <div>
                    <span>Loại hộ</span>
                    <strong>
                      {TYPE_LABELS[selected.householdType || ""] ||
                        selected.householdType || "Chưa phân loại"}
                    </strong>
                  </div>
                </div>

                <div className="household-member-header">
                  <h3>Thành viên hộ gia đình</h3>
                  <div className="household-actions">
                    <button
                      className="household-secondary-btn"
                      type="button"
                      onClick={openSplitForm}
                    >
                      Tách hộ
                    </button>
                    <button
                      className="household-secondary-btn"
                      type="button"
                      onClick={() => void openMergeForm()}
                    >
                      Nhập hộ
                    </button>
                    <button
                      className="household-secondary-btn"
                      type="button"
                      onClick={() => {
                        setError("");
                        setBirthForm({
                          fullName: "",
                          birthDate: todayInputDate(),
                          gender: "",
                          relationship: "Con",
                          documentNumber: "",
                          documentDate: "",
                          notes: ""
                        });
                        setShowBirthForm(true);
                      }}
                    >
                      ＋ Khai sinh
                    </button>
                    <button
                      className="household-primary-btn"
                      onClick={() => {
                        setError("");
                        resetResidentSelection();
                        setMemberForm(previous => ({
                          ...previous,
                          isHead: !(selected.members || []).some(member => !member.endDate)
                        }));
                        setShowMemberForm(true);
                      }}
                    >
                      ＋ Thêm thành viên
                    </button>
                  </div>
                </div>

                <div className="household-members-table">
                  <table className="household-table">
                    <thead>
                      <tr>
                        <th>Mã nhân khẩu</th>
                        <th>Họ và tên</th>
                        <th>Quan hệ</th>
                        <th>Chủ hộ</th>
                        <th>Thao tác</th>
                      </tr>
                    </thead>

                    <tbody>
                      {(selected.members || [])
                        .filter(member => !member.endDate)
                        .map(member => (
                          <tr key={member.id}>
                            <td>{member.resident?.residentCode || "—"}</td>
                            <td>{member.resident?.fullName || member.residentId}</td>
                            <td>
                              {editingRelationshipId === member.id ? (
                                <select
                                  value={relationshipDraft}
                                  onChange={event => setRelationshipDraft(event.target.value)}
                                >
                                  <option value="">Chọn quan hệ</option>

                                  {RELATIONSHIPS
                                    .filter(item => member.isHead ? item === "Chủ hộ" : item !== "Chủ hộ")
                                    .map(item => (
                                      <option key={item} value={item}>
                                        {item}
                                      </option>
                                    ))}
                                </select>
                              ) : (
                                member.relationship || "—"
                              )}
                            </td>
                            <td>
                              {member.isHead ? (
                                <span className="household-head-label">Chủ hộ</span>
                              ) : "—"}
                            </td>
                            <td>
                              <div className="household-actions">
                                {editingRelationshipId === member.id ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleSaveRelationship(member)}
                                      disabled={saving}
                                    >
                                      {saving ? "Đang lưu..." : "Lưu"}
                                    </button>

                                    <button
                                      type="button"
                                      className="danger"
                                      onClick={() => {
                                        setEditingRelationshipId(null);
                                        setRelationshipDraft("");
                                      }}
                                    >
                                      Hủy
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => startEditRelationship(member)}
                                  >
                                    Sửa quan hệ
                                  </button>
                                )}
                                {!member.isHead && (
                                  <button onClick={() => handleChangeHead(member)}>
                                    Chuyển chủ hộ
                                  </button>
                                )}
                                <button
                                  className="danger"
                                  onClick={() => openEndMemberForm(member, "death")}
                                  title={member.isHead ? "Phải chuyển quyền chủ hộ trước" : "Ghi nhận khai tử"}
                                >
                                  Khai tử
                                </button>
                                <button
                                  className="danger"
                                  onClick={() => openEndMemberForm(member, "move_out")}
                                  title={
                                    member.isHead
                                      ? "Phải chuyển quyền chủ hộ trước"
                                      : "Kết thúc tư cách thành viên"
                                  }
                                >
                                  Kết thúc
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}

                      {!(selected.members || []).some(member => !member.endDate) && (
                        <tr>
                          <td colSpan={5} className="household-empty">
                            Hộ chưa có thành viên.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* FORM THÊM THÀNH VIÊN */}
      {showMemberForm && selected && (
        <div className="household-modal-overlay">
          <form className="household-modal" onSubmit={handleAddMember}>
            <div className="household-modal-header">
              <h2>Thêm thành viên vào hộ</h2>
              <button
                type="button"
                onClick={() => {
                   setShowMemberForm(false);
                   setErrorForm("");
                }}
              >
                ×
              </button>
            </div>

            {errorForm && <div className="household-error" role="alert">{errorForm}</div>}
            <div className="resident-lookup">
              <label>Tìm nhân khẩu *</label>

              <div className="resident-search-input">
                <input
                  type="search"
                  value={residentSearch}
                  disabled={!!selectedResident}
                  onChange={event => {
                    setResidentSearch(event.target.value);
                    setSelectedResident(null);

                    setMemberForm(previous => ({
                      ...previous,
                      residentId: ""
                    }));
                  }}
                  placeholder="Nhập họ tên, mã nhân khẩu hoặc số CCCD..."
                />

                {selectedResident && (
                  <button
                    type="button"
                    onClick={resetResidentSelection}
                    title="Chọn nhân khẩu khác"
                  >
                    ×
                  </button>
                )}
              </div>

              {!selectedResident && residentSearch.trim().length >= 2 && (
                <div className="resident-search-results">
                  {residentSearching ? (
                    <p className="resident-search-message">
                      Đang tìm kiếm nhân khẩu...
                    </p>
                  ) : residentResults.length > 0 ? (
                    residentResults.map(resident => (
                      <button
                        type="button"
                        key={resident.id}
                        className="resident-search-item"
                        onClick={() => selectResident(resident)}
                      >
                        <strong>{resident.fullName}</strong>

                        <span>
                          Mã: {resident.residentCode}
                          {" · "}
                          CCCD: {resident.nationalId || "Chưa cập nhật"}
                        </span>

                        <span>
                          Ngày sinh: {resident.birthDate || "Chưa cập nhật"}
                          {" · "}
                          Giới tính: {
                            resident.gender === "male"
                              ? "Nam"
                              : resident.gender === "female"
                                ? "Nữ"
                                : resident.gender === "other"
                                  ? "Khác"
                                  : "Chưa cập nhật"
                          }
                        </span>
                        {resident.status === "moved_out" && (
                          <span>Đã chuyển đi · Có thể tiếp nhận trở lại</span>
                        )}
                      </button>
                    ))
                  ) : (
                    <p className="resident-search-message">
                      Không tìm thấy nhân khẩu phù hợp.
                    </p>
                  )}
                </div>
              )}

              {selectedResident && (
                <div className="resident-selected-card">
                  <div className="resident-selected-header">
                    <strong>Thông tin nhân khẩu đã chọn</strong>
                    <span>Đã chọn</span>
                  </div>

                  <div className="resident-selected-info">
                    <div>
                      <span>Họ và tên</span>
                      <strong>{selectedResident.fullName}</strong>
                    </div>

                    <div>
                      <span>Mã nhân khẩu</span>
                      <strong>{selectedResident.residentCode}</strong>
                    </div>

                    <div>
                      <span>Số CCCD</span>
                      <strong>{selectedResident.nationalId || "Chưa cập nhật"}</strong>
                    </div>

                    <div>
                      <span>Ngày sinh</span>
                      <strong>{selectedResident.birthDate || "Chưa cập nhật"}</strong>
                    </div>

                    <div>
                      <span>Giới tính</span>
                      <strong>
                        {selectedResident.gender === "male"
                          ? "Nam"
                          : selectedResident.gender === "female"
                            ? "Nữ"
                            : selectedResident.gender === "other"
                              ? "Khác"
                              : "Chưa cập nhật"}
                      </strong>
                    </div>

                    <div>
                      <span>Số điện thoại</span>
                      <strong>{selectedResident.phone || "Chưa cập nhật"}</strong>
                    </div>

                    <div className="resident-selected-address">
                      <span>Địa chỉ thường trú</span>
                      <strong>
                        {selectedResident.permanentAddress || "Chưa cập nhật"}
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              <small className="resident-search-hint">
                Có thể tìm bằng họ tên, mã nhân khẩu hoặc CCCD.
              </small>
            </div>

            <label>Quan hệ với chủ hộ *</label>
            <select
              required
              value={memberForm.relationship}
              onChange={event => setMemberForm({
                ...memberForm,
                relationship: event.target.value,
                isHead: event.target.value === "Chủ hộ" ? true : memberForm.isHead
              })}
            >
              <option value="">Chọn quan hệ</option>
              {[
                "Chủ hộ",
                "Vợ",
                "Chồng",
                "Con trai",
                "Con gái",
                "Cha",
                "Mẹ",
                "Ông",
                "Bà",
                "Cháu",
                "Anh",
                "Chị",
                "Em",
                "Khác"
              ].map(item => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>

            <label>Ngày bắt đầu</label>
            <input
              type="date"
              value={memberForm.startDate}
              onChange={event => setMemberForm({
                ...memberForm,
                startDate: event.target.value
              })}
            />

            <label className="household-checkbox-label">
              <input
                type="checkbox"
                checked={memberForm.isHead}
                onChange={event => setMemberForm({
                  ...memberForm,
                  isHead: event.target.checked,
                  relationship: event.target.checked
                    ? "Chủ hộ"
                    : memberForm.relationship === "Chủ hộ" ? "Khác" : memberForm.relationship
                })}
              />
              Là chủ hộ
            </label>

            <label>Ghi chú</label>
            <textarea
              rows={2}
              value={memberForm.notes}
              onChange={event => setMemberForm({
                ...memberForm,
                notes: event.target.value
              })}
            />

            <div className="household-modal-actions">
              <button
                type="button"
                className="household-cancel-btn"
                onClick={() => {
                  setShowMemberForm(false);
                  setErrorForm("");
                  resetResidentSelection();
                  setMemberForm({
                    residentId: "",
                    relationship: "",
                    startDate: todayInputDate(),
                    isHead: false,
                    notes: ""
                  });
                }}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="household-primary-btn"
                disabled={saving}
              >
                {saving ? "Đang lưu..." : "Thêm thành viên"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showSplitForm && selected && (
        <div className="household-modal-overlay">
          <form className="household-modal household-operation-modal" onSubmit={handleSplitHousehold}>
            <div className="household-modal-header">
              <h2>Tách hộ gia đình</h2>
              <button type="button" onClick={() => {
                setShowSplitForm(false);
                setError("");
              }}>
                ×
              </button>
            </div>
            {error && <div className="household-error" role="alert">{error}</div>}
            <p className="household-form-hint">
              Chọn thành viên chuyển sang hộ mới và chỉ định chủ hộ cho cả hộ mới lẫn hộ còn lại (nếu cần). Sau khi tách, hãy rà soát quan hệ của các thành viên với chủ hộ mới.
            </p>
            <label>Địa chỉ hộ mới *</label>
            <input required value={splitForm.address}
              onChange={event => setSplitForm({ ...splitForm, address: event.target.value })} />
            <label>Thôn</label>
            <input value={splitForm.hamlet}
              onChange={event => setSplitForm({ ...splitForm, hamlet: event.target.value })} />
            <label>Ngày tách hộ *</label>
            <input required type="date" value={splitForm.effectiveDate}
              onChange={event => setSplitForm({ ...splitForm, effectiveDate: event.target.value })} />

            <div className="household-operation-member-list">
              <strong>Thành viên chuyển sang hộ mới *</strong>
              {(selected.members || []).filter(member => !member.endDate).map(member => (
                <label key={member.id} className="household-operation-member">
                  <input type="checkbox" checked={splitForm.memberIds.includes(member.id)}
                    onChange={event => {
                      const memberIds = event.target.checked
                        ? [...splitForm.memberIds, member.id]
                        : splitForm.memberIds.filter(id => id !== member.id);
                      const remainingIds = (selected.members || [])
                        .filter(item => !item.endDate && !memberIds.includes(item.id))
                        .map(item => item.id);
                      setSplitForm({
                        ...splitForm,
                        memberIds,
                        newHeadMemberId: splitForm.newHeadMemberId && memberIds.includes(splitForm.newHeadMemberId)
                          ? splitForm.newHeadMemberId
                          : "",
                        replacementHeadMemberId: remainingIds.includes(splitForm.replacementHeadMemberId)
                          ? splitForm.replacementHeadMemberId
                          : ""
                      });
                    }} />
                  <span>
                    <strong>{member.resident?.fullName || member.residentId}</strong>
                    <small> ({member.resident?.residentCode || "—"} · {member.relationship}{member.isHead ? " · Chủ hộ hiện tại" : ""}) </small>
                  </span>
                </label>
              ))}
            </div>

            <label>Chủ hộ mới *</label>
            <select required value={splitForm.newHeadMemberId}
              onChange={event => setSplitForm({ ...splitForm, newHeadMemberId: event.target.value })}>
              <option value="">Chọn chủ hộ cho hộ mới</option>
              {(selected.members || []).filter(member => !member.endDate && splitForm.memberIds.includes(member.id)).map(member => (
                <option key={member.id} value={member.id}>{member.resident?.fullName || member.residentId}</option>
              ))}
            </select>

            {(() => {
              const active = (selected.members || []).filter(member => !member.endDate);
              const currentHead = active.find(member => member.isHead);
              const remaining = active.filter(member => !splitForm.memberIds.includes(member.id));
              return (!currentHead || splitForm.memberIds.includes(currentHead.id)) && remaining.length > 0 ? (
                <>
                  <label>Chủ hộ mới của hộ cũ *</label>
                  <select required value={splitForm.replacementHeadMemberId}
                    onChange={event => setSplitForm({ ...splitForm, replacementHeadMemberId: event.target.value })}>
                    <option value="">Chọn chủ hộ cho hộ còn lại</option>
                    {remaining.map(member => (
                      <option key={member.id} value={member.id}>{member.resident?.fullName || member.residentId}</option>
                    ))}
                  </select>
                </>
              ) : null;
            })()}

            <label>Ghi chú</label>
            <textarea rows={2} value={splitForm.notes}
              onChange={event => setSplitForm({ ...splitForm, notes: event.target.value })} />
            <div className="household-modal-actions">
              <button type="button" className="household-cancel-btn" onClick={() => {
                setShowSplitForm(false);
                setError("");
              }} disabled={saving}>Hủy</button>
              <button type="submit" className="household-primary-btn" disabled={saving}>
                {saving ? "Đang xử lý..." : "Xác nhận tách hộ"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showMergeForm && selected && (
        <div className="household-modal-overlay">
          <form className="household-modal household-operation-modal" onSubmit={handleMergeHousehold}>
            <div className="household-modal-header">
              <h2>Nhập hộ gia đình</h2>
              <button type="button" onClick={() => {
                setShowMergeForm(false);
                setErrorForm("");
              }}>
                ×
              </button>
            </div>
            {errorForm && <div className="household-error" role="alert">{errorForm}</div>}
            <p className="household-form-hint">
              Toàn bộ thành viên của hộ nguồn sẽ được chuyển vào hộ <strong>{selected.householdCode}</strong>. Hộ nguồn sẽ được lưu trữ. Quan hệ với chủ hộ cần được rà soát sau khi nhập.
            </p>
            <label>Hộ gia đình cần nhập *</label>
            <select required value={mergeForm.sourceHouseholdId}
              onChange={event => setMergeForm({ ...mergeForm, sourceHouseholdId: event.target.value })}>
              <option value="">Chọn hộ nguồn</option>
              {mergeCandidates.map(item => (
                <option key={item.id} value={item.id}>{item.householdCode} - {item.address}</option>
              ))}
            </select>
            {mergeCandidates.length === 0 && <small>Không có hộ gia đình khác đang hoạt động.</small>}
            <label>Ngày nhập hộ *</label>
            <input required type="date" value={mergeForm.effectiveDate}
              onChange={event => setMergeForm({ ...mergeForm, effectiveDate: event.target.value })} />
            <label>Ghi chú</label>
            <textarea rows={2} value={mergeForm.notes}
              onChange={event => setMergeForm({ ...mergeForm, notes: event.target.value })} />
            <div className="household-modal-actions">
              <button type="button" className="household-cancel-btn" onClick={() => {
                setShowMergeForm(false);
                setErrorForm("");
              }} disabled={saving}>Hủy</button>
              <button type="submit" className="household-primary-btn" disabled={saving || mergeCandidates.length === 0}>
                {saving ? "Đang xử lý..." : "Xác nhận nhập hộ"}
              </button>
            </div>
          </form>
        </div>
      )}

      {endingMember && selected && (
        <div className="household-modal-overlay">
          <form className="household-modal" onSubmit={handleEndMember}>
            <div className="household-modal-header">
              <h2>{endForm.changeType === "death" ? "Ghi nhận khai tử" : "Kết thúc tư cách thành viên"}</h2>
              <button type="button" onClick={() => {
                setEndingMember(null);
                setError("");
              }}>
                ×
              </button>
            </div>
            {error && <div className="household-error" role="alert">{error}</div>}
            <p className="household-form-hint">
              Nhân khẩu: <strong>{endingMember.resident?.fullName || "—"}</strong>
              {" · "}Mã: {endingMember.resident?.residentCode || "—"}
            </p>
            <label>{endForm.changeType === "death" ? "Ngày mất *" : "Ngày chuyển đi *"}</label>
            <input required type="date" value={endForm.effectiveDate}
              onChange={event => setEndForm({ ...endForm, effectiveDate: event.target.value })} />
            <label>Số giấy tờ liên quan</label>
            <input value={endForm.documentNumber}
              onChange={event => setEndForm({ ...endForm, documentNumber: event.target.value })} />
            <label>Ngày cấp giấy tờ</label>
            <input type="date" value={endForm.documentDate}
              onChange={event => setEndForm({ ...endForm, documentDate: event.target.value })} />
            <label>Ghi chú / Lý do</label>
            <textarea rows={2} value={endForm.notes}
              onChange={event => setEndForm({ ...endForm, notes: event.target.value })} />
            <div className="household-modal-actions">
              <button type="button" className="household-cancel-btn"
                onClick={() => {
                  setEndingMember(null);
                  setError("");
                }} disabled={saving}>Hủy</button>
              <button type="submit" className="household-primary-btn" disabled={saving}>
                {saving ? "Đang lưu..." : "Xác nhận"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showBirthForm && selected && (
        <div className="household-modal-overlay">
          <form className="household-modal" onSubmit={handleRegisterBirth}>
            <div className="household-modal-header">
              <h2>Đăng ký khai sinh</h2>
              <button type="button" onClick={() => {
                setShowBirthForm(false);
                setError("");
              }}>
                ×
              </button>
            </div>
            {error && <div className="household-error" role="alert">{error}</div>}
            <p className="household-form-hint">
              Hệ thống sẽ tự tạo hồ sơ nhân khẩu, thêm trẻ vào hộ và ghi nhận biến động khai sinh.
            </p>
            <label>Họ và tên trẻ *</label>
            <input required maxLength={150} value={birthForm.fullName}
              onChange={event => setBirthForm({ ...birthForm, fullName: event.target.value })} />
            <label>Ngày sinh *</label>
            <input required type="date" value={birthForm.birthDate}
              onChange={event => setBirthForm({ ...birthForm, birthDate: event.target.value })} />
            <label>Giới tính</label>
            <select value={birthForm.gender}
              onChange={event => setBirthForm({ ...birthForm, gender: event.target.value })}>
              <option value="">Chưa xác định</option>
              <option value="male">Nam</option>
              <option value="female">Nữ</option>
              <option value="other">Khác</option>
            </select>
            <label>Quan hệ với chủ hộ</label>
            <select value={birthForm.relationship}
              onChange={event => setBirthForm({ ...birthForm, relationship: event.target.value })}>
              <option value="Con">Con</option>
              <option value="Con trai">Con trai</option>
              <option value="Con gái">Con gái</option>
              <option value="Cháu">Cháu</option>
              <option value="Khác">Khác</option>
            </select>
            <label>Số giấy khai sinh (nếu có)</label>
            <input value={birthForm.documentNumber}
              onChange={event => setBirthForm({ ...birthForm, documentNumber: event.target.value })} />
            <label>Ngày cấp giấy khai sinh</label>
            <input type="date" value={birthForm.documentDate}
              onChange={event => setBirthForm({ ...birthForm, documentDate: event.target.value })} />
            <label>Ghi chú</label>
            <textarea rows={2} value={birthForm.notes}
              onChange={event => setBirthForm({ ...birthForm, notes: event.target.value })} />
            <div className="household-modal-actions">
              <button type="button" className="household-cancel-btn"
                onClick={() => {
                  setShowBirthForm(false);
                  setError("");
                }} disabled={saving}>Hủy</button>
              <button type="submit" className="household-primary-btn" disabled={saving}>
                {saving ? "Đang lưu..." : "Đăng ký khai sinh"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
