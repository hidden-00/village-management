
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
  type ResidentLookupItem
} from "../services/household.service";

import "./HouseholdsPage.css";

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
  inactive: "Ngừng hoạt động"
};

const emptyForm: HouseholdPayload = {
  address: "",
  hamlet: "Lạc Điền",
  householdType: "",
  notes: ""
};

export default function HouseholdsPage() {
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

  const [residentSearch, setResidentSearch] = useState("");
  const [residentResults, setResidentResults] = useState<ResidentLookupItem[]>([]);
  const [selectedResident, setSelectedResident] =
    useState<ResidentLookupItem | null>(null);
  const [residentSearching, setResidentSearching] = useState(false);
  const [memberForm, setMemberForm] = useState({
    residentId: "",
    relationship: "",
    startDate: new Date().toISOString().slice(0, 10),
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
      address: household.address,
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

    if (!form.address.trim()) {
      setError("Vui lòng nhập địa chỉ hộ gia đình.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      if (editing && selected) {
        await updateHousehold(selected.id, form);
        await openDetail(selected.id);
      } else {
        const created = await createHousehold(form);
        await openDetail(created.id);
      }

      setShowForm(false);
      await loadHouseholds();
    } catch (err: any) {
      setError(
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
      setError("Vui lòng tìm và chọn nhân khẩu.");
      return;
    }

    if (!memberForm.relationship.trim()) {
      setError("Vui lòng nhập quan hệ với chủ hộ.");
      return;
    }

    try {
      setSaving(true);
      setError("");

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
        startDate: new Date().toISOString().slice(0, 10),
        isHead: false,
        notes: ""
      });
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        "Không thể thêm thành viên."
      );
      setShowMemberForm(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemoveMember(member: HouseholdMember) {
    if (!selected) return;

    if (member.isHead) {
      setError("Không thể kết thúc tư cách thành viên của chủ hộ. Vui lòng chuyển quyền chủ hộ cho thành viên khác trước.");
      return;
    }

    const confirmed = window.confirm(
      `Bạn có chắc muốn kết thúc tư cách thành viên của ${member.resident?.fullName}?`
    );

    if (!confirmed) return;

    try {
      setError("");

      await removeHouseholdMember(selected.id, member.id);

      await openDetail(selected.id);
      await loadHouseholds();
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
        "Không thể kết thúc tư cách thành viên. Vui lòng thử lại."
      );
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

        <button
          className="household-primary-btn"
          onClick={openCreateForm}
        >
          <span>＋</span> Thêm hộ gia đình
        </button>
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
          <option value="inactive">Ngừng hoạt động</option>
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
              <button onClick={() => setSelected(null)}>×</button>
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
                  <button
                    className="household-primary-btn"
                    onClick={() => {
                      setError("");
                      resetResidentSelection();
                      setShowMemberForm(true);
                    }}
                  >
                    ＋ Thêm thành viên
                  </button>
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

                                  {RELATIONSHIPS.map(item => (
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
                                  onClick={() => handleRemoveMember(member)}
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
                onClick={() => setShowMemberForm(false)}
              >
                ×
              </button>
            </div>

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
                relationship: event.target.value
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
                  isHead: event.target.checked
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
                onClick={() => setShowMemberForm(false)}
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
    </div>
  );
}
