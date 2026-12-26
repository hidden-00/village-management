
import { useCallback, useEffect, useState } from "react";
import {
    Search,
    Plus,
    Eye,
    Pencil,
    Trash2,
    ArchiveRestore,
    RefreshCw,
    Users,
    UserRound,
    X,
    Filter,
    Download,
} from "lucide-react";

import type {
    Resident,
    ResidentFormData,
    Gender,
    MaritalStatus,
} from "../types/resident";

import {
    GENDER_LABELS,
    MARITAL_STATUS_LABELS,
    RESIDENT_STATUS_LABELS,
    labelOf,
} from "../utils/vi-labels";

import {
    archiveResident,
    restoreResident,
    createResident,
    getResident,
    getResidentStats,
    getResidents,
    getResidentHouseholdHistory,
    updateResident,
    exportResidentsExcel,
} from "../services/resident.service";

import "./ResidentsPage.css";

type ModalMode = "create" | "edit" | "detail";

const emptyForm: ResidentFormData = {
    fullName: "",
    birthDate: "",
    gender: "male",
    nationalId: "",
    nationalIdIssueDate: "",
    nationalIdIssuePlace: "",
    placeOfOrigin: "",
    placeOfBirth: "",
    permanentAddress: "",
    temporaryAddress: "",
    ethnicity: "Kinh",
    nationality: "Việt Nam",
    religion: "",
    occupation: "",
    workplace: "",
    phone: "",
    email: "",
    maritalStatus: "single",
    status: "active",
    notes: "",
};

function formatDate(value?: string | null) {
    if (!value) return "—";

    const date = new Date(`${value}T00:00:00`);

    if (Number.isNaN(date.getTime())) return "—";

    return new Intl.DateTimeFormat("vi-VN").format(date);
}

function calculateAge(value?: string | null) {
    if (!value) return "—";

    const birth = new Date(`${value}T00:00:00`);
    if (Number.isNaN(birth.getTime())) return "—";

    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();

    const beforeBirthday =
        today.getMonth() < birth.getMonth() ||
        (today.getMonth() === birth.getMonth() &&
            today.getDate() < birth.getDate());

    if (beforeBirthday) age--;

    return age >= 0 ? String(age) : "—";
}

export default function ResidentsPage() {
    const [exporting, setExporting] = useState(false);
    const [residents, setResidents] = useState<Resident[]>([]);
    const [keyword, setKeyword] = useState("");
    const [genderFilter, setGenderFilter] = useState("all");
    const [statusFilter, setStatusFilter] = useState("all");
    const [stats, setStats] = useState({ total: 0, active: 0, male: 0, female: 0 });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [errorForm, setErrorForm] = useState("");

    const [modalMode, setModalMode] = useState<ModalMode | null>(null);
    const [selectedResident, setSelectedResident] = useState<Resident | null>(null);
    const [householdInfo, setHouseholdInfo] = useState<Awaited<ReturnType<typeof getResidentHouseholdHistory>> | null>(null);
    const [householdInfoLoading, setHouseholdInfoLoading] = useState(false);
    const [form, setForm] = useState<ResidentFormData>(emptyForm);

    const loadResidents = useCallback(async () => {
        setLoading(true);
        setError("");
        try {
            const [list, summary] = await Promise.all([
                getResidents({
                    page: 1,
                    limit: 100,
                    search: keyword.trim() || undefined,
                    gender: genderFilter !== "all" ? genderFilter : undefined,
                    status:
                        statusFilter !== "all" && statusFilter !== "archived"
                            ? statusFilter
                            : undefined,
                    archived: statusFilter === "archived",
                }),
                getResidentStats(),
            ]);
            const sortedResidents = [...list.items].sort((a, b) =>
                (a.residentCode ?? "").localeCompare(
                    b.residentCode ?? "",
                    "en",
                    {
                        numeric: true,
                        sensitivity: "base",
                    }
                )
            );

            setResidents(sortedResidents);
            const genderCounts = Array.isArray(summary.gender) ? summary.gender : [];
            setStats({
                total: Number(summary.total) || 0,
                active: Number(summary.active) || 0,
                male: Number(genderCounts.find((item) => item.value === "male")?.count) || 0,
                female: Number(genderCounts.find((item) => item.value === "female")?.count) || 0,
            });
        } catch (err) {
            setError(getErrorMessage(err, "Không thể tải danh sách nhân khẩu."));
        } finally {
            setLoading(false);
        }
    }, [keyword, genderFilter, statusFilter]);

    useEffect(() => {
        const timer = window.setTimeout(() => void loadResidents(), 250);
        return () => window.clearTimeout(timer);
    }, [loadResidents]);

    const filteredResidents = residents;

    const openCreate = () => {
        setSelectedResident(null);
        setForm({ ...emptyForm });
        setModalMode("create");
    };

    const openEdit = async (resident: Resident) => {
        setError("");
        setErrorForm("");
        try {
            const detail = await getResident(resident.id);
            setSelectedResident(detail);
            setForm({
                ...detail,
                birthDate: detail.birthDate ?? "",
                nationalId: detail.nationalId ?? "",
                nationalIdIssueDate: detail.nationalIdIssueDate ?? "",
                nationalIdIssuePlace: detail.nationalIdIssuePlace ?? "",
                placeOfOrigin: detail.placeOfOrigin ?? "",
                placeOfBirth: detail.placeOfBirth ?? "",
                permanentAddress: detail.permanentAddress ?? "",
                temporaryAddress: detail.temporaryAddress ?? "",
                ethnicity: detail.ethnicity ?? "",
                nationality: detail.nationality ?? "Việt Nam",
                religion: detail.religion ?? "",
                occupation: detail.occupation ?? "",
                workplace: detail.workplace ?? "",
                phone: detail.phone ?? "",
                email: detail.email ?? "",
                notes: detail.notes ?? "",
            });
            setModalMode("edit");
        } catch (err) {
            setError(getErrorMessage(err, "Không thể tải hồ sơ nhân khẩu."));
        }
    };

    const openDetail = async (resident: Resident) => {
        setError("");
        try {
            setHouseholdInfoLoading(true);
            const [detail, householdData] = await Promise.all([
                getResident(resident.id),
                getResidentHouseholdHistory(resident.id),
            ]);
            setSelectedResident(detail);
            setHouseholdInfo(householdData);
            setModalMode("detail");
        } catch (err) {
            setError(getErrorMessage(err, "Không thể tải thông tin nhân khẩu."));
        } finally {
            setHouseholdInfoLoading(false);
        }
    };

    const closeModal = () => {
        setModalMode(null);
        setSelectedResident(null);
        setHouseholdInfo(null);
    };

    const updateField = <K extends keyof ResidentFormData>(key: K, value: ResidentFormData[K]) => {
        setForm((current) => ({ ...current, [key]: value }));
    };

    const saveResident = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!form.fullName.trim()) {
            alert("Vui lòng nhập họ và tên.");
            return;
        }

        setSaving(true);
        setError("");
        const payload: ResidentFormData = {
            ...form,
            fullName: form.fullName.trim(),
            birthDate: form.birthDate || null,
            nationalId: form.nationalId || null,
            nationalIdIssueDate: form.nationalIdIssueDate || null,
            nationalIdIssuePlace: form.nationalIdIssuePlace || null,
            placeOfOrigin: form.placeOfOrigin || null,
            placeOfBirth: form.placeOfBirth || null,
            permanentAddress: form.permanentAddress || null,
            temporaryAddress: form.temporaryAddress || null,
            ethnicity: form.ethnicity || null,
            religion: form.religion || null,
            occupation: form.occupation || null,
            workplace: form.workplace || null,
            phone: form.phone || null,
            email: form.email || null,
            notes: form.notes || null,
        };

        try {
            if (modalMode === "create") await createResident(payload);
            else if (modalMode === "edit" && selectedResident) await updateResident(selectedResident.id, payload);
            closeModal();
            await loadResidents();
        } catch (err) {
            setErrorForm(getErrorMessage(err, "Không thể lưu hồ sơ nhân khẩu."));
        } finally {
            setSaving(false);
        }
    };

    const deleteResident = async (resident: Resident) => {
        const confirmed = window.confirm(`Bạn có chắc muốn lưu trữ hồ sơ ${resident.fullName}? Hồ sơ sẽ không bị xóa và có thể khôi phục sau này.`);
        if (!confirmed) return;
        const reason = window.prompt("Lý do lưu trữ (có thể để trống):", "");
        if (reason === null) return;
        setError("");
        try {
            await archiveResident(resident.id, reason.trim() || undefined);
            await loadResidents();
        } catch (err) {
            setError(getErrorMessage(err, "Không thể lưu trữ hồ sơ nhân khẩu."));
        }
    };

    const restoreArchivedResident = async (resident: Resident) => {
        const confirmed = window.confirm(`Khôi phục hồ sơ ${resident.fullName} (${resident.residentCode})? Hồ sơ sẽ giữ nguyên CCCD và mã nhân khẩu.`);
        if (!confirmed) return;
        const reason = window.prompt("Lý do khôi phục (có thể để trống):", "");
        if (reason === null) return;
        setError("");
        try {
            await restoreResident(resident.id, reason.trim() || undefined);
            if (statusFilter === "archived") setStatusFilter("all");
            await loadResidents();
            setModalMode(null);
            setSelectedResident(null);
        } catch (err) {
            setError(getErrorMessage(err, "Không thể khôi phục hồ sơ nhân khẩu."));
        }
    };

    const handleExportExcel = async () => {
        try {
            setExporting(true);
            await exportResidentsExcel();
        } catch (err) {
            setError(getErrorMessage(err, "Không thể xuất danh sách dân cư ra Excel."));
        } finally {
            setExporting(false);
        }
    };

    return (
        <div className="resident-page">
            <div className="resident-page-heading">
                <div>
                    <h1>Quản lý nhân khẩu</h1>
                    <p>Quản lý hồ sơ và thông tin nhân khẩu trong thôn.</p>
                </div>

                <div className="resident-heading-actions">
                    <button className="resident-secondary-btn" onClick={handleExportExcel} disabled={exporting}>
                        <Download size={17} /> {exporting ? "Đang xuất..." : "Xuất Excel"}
                    </button>
                    <button className="resident-primary-btn" onClick={openCreate}>
                        <Plus size={18} />
                        Thêm nhân khẩu
                    </button>
                </div>
            </div>

            <div className="resident-stats">
                <div className="resident-stat-card">
                    <div className="resident-stat-icon blue">
                        <Users size={21} />
                    </div>
                    <div>
                        <span>Tổng nhân khẩu</span>
                        <strong>{stats.total}</strong>
                    </div>
                </div>

                <div className="resident-stat-card">
                    <div className="resident-stat-icon green">
                        <UserRound size={21} />
                    </div>
                    <div>
                        <span>Đang cư trú</span>
                        <strong>{stats.active}</strong>
                    </div>
                </div>

                <div className="resident-stat-card">
                    <div className="resident-stat-icon blue">
                        <UserRound size={21} />
                    </div>
                    <div>
                        <span>Nam</span>
                        <strong>{stats.male}</strong>
                    </div>
                </div>

                <div className="resident-stat-card">
                    <div className="resident-stat-icon purple">
                        <UserRound size={21} />
                    </div>
                    <div>
                        <span>Nữ</span>
                        <strong>{stats.female}</strong>
                    </div>
                </div>
            </div>

            {error && <div className="resident-error" role="alert">{error}</div>}

            <section className="resident-panel">
                <div className="resident-toolbar">
                    <div className="resident-search">
                        <Search size={18} />
                        <input
                            value={keyword}
                            onChange={(event) => setKeyword(event.target.value)}
                            placeholder="Tìm theo họ tên, mã nhân khẩu, CCCD, số điện thoại..."
                        />
                        {keyword && (
                            <button
                                className="resident-clear-search"
                                onClick={() => setKeyword("")}
                                aria-label="Xóa từ khóa"
                            >
                                <X size={16} />
                            </button>
                        )}
                    </div>

                    <div className="resident-filters">
                        <Filter size={17} />

                        <select
                            value={genderFilter}
                            onChange={(event) => setGenderFilter(event.target.value)}
                        >
                            <option value="all">Tất cả giới tính</option>
                            <option value="male">Nam</option>
                            <option value="female">Nữ</option>
                            <option value="other">Khác</option>
                        </select>

                        <select
                            value={statusFilter}
                            onChange={(event) => setStatusFilter(event.target.value)}
                        >
                            <option value="all">Tất cả trạng thái</option>
                            <option value="active">Đang cư trú</option>
                            <option value="deceased">Đã mất</option>
                            <option value="moved_out">Đã chuyển đi</option>
                            <option value="archived">Đã lưu trữ</option>
                        </select>
                    </div>
                </div>

                <div className="resident-table-wrapper">
                    <table className="resident-table">
                        <thead>
                            <tr>
                                <th>Mã nhân khẩu</th>
                                <th>Họ và tên</th>
                                <th>Ngày sinh</th>
                                <th>Tuổi</th>
                                <th>Giới tính</th>
                                <th>Số CCCD</th>
                                <th>Tình trạng hôn nhân</th>
                                <th>Trạng thái</th>
                                <th>Thao tác</th>
                            </tr>
                        </thead>

                        <tbody>
                            {loading ? (
                                <tr><td colSpan={9} className="resident-empty">Đang tải dữ liệu...</td></tr>
                            ) : filteredResidents.map((resident) => (
                                <tr key={resident.id}>
                                    <td>
                                        <span className="resident-code">
                                            {resident.residentCode}
                                        </span>
                                    </td>

                                    <td>
                                        <strong>{resident.fullName}</strong>
                                    </td>

                                    <td>{formatDate(resident.birthDate)}</td>
                                    <td>{calculateAge(resident.birthDate)}</td>

                                    <td>
                                        {labelOf(GENDER_LABELS, resident.gender)}
                                    </td>

                                    <td>{resident.nationalId || "—"}</td>

                                    <td>
                                        {labelOf(
                                            MARITAL_STATUS_LABELS,
                                            resident.maritalStatus,
                                        )}
                                    </td>

                                    <td>
                                        <span
                                            className={`resident-status status-${resident.archivedAt ? "archived" : resident.status}`}
                                        >
                                            {resident.archivedAt
                                                ? RESIDENT_STATUS_LABELS.archived
                                                : labelOf(RESIDENT_STATUS_LABELS, resident.status)}
                                        </span>
                                    </td>

                                    <td>
                                        <div className="resident-actions">
                                            <button
                                                title="Xem chi tiết"
                                                onClick={() => openDetail(resident)}
                                            >
                                                <Eye size={17} />
                                            </button>

                                            {!resident.archivedAt ? (
                                                <>
                                                    <button title="Chỉnh sửa" onClick={() => openEdit(resident)}><Pencil size={17} /></button>
                                                    <button title="Lưu trữ hồ sơ" className="danger" onClick={() => deleteResident(resident)}><Trash2 size={17} /></button>
                                                </>
                                            ) : (
                                                <button title="Khôi phục hồ sơ" onClick={() => restoreArchivedResident(resident)}><ArchiveRestore size={17} /></button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}

                            {!loading && filteredResidents.length === 0 && (
                                <tr>
                                    <td colSpan={9} className="resident-empty">
                                        Không tìm thấy nhân khẩu phù hợp.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="resident-table-footer">
                    <span className="resident-table-count">
                        Hiển thị <strong>{filteredResidents.length}</strong> nhân khẩu
                    </span>
                    <button
                        type="button"
                        className="resident-refresh-btn"
                        onClick={() => void loadResidents()}
                        disabled={loading}
                        title="Tải lại danh sách"
                    >
                        <RefreshCw size={15} className={loading ? "is-spinning" : ""} />
                        <span>{loading ? "Đang tải..." : "Tải lại"}</span>
                    </button>
                </div>
            </section>

            {modalMode && (
                <div className="resident-modal-overlay" onMouseDown={closeModal}>
                    <section
                        className="resident-modal"
                        onMouseDown={(event) => event.stopPropagation()}
                    >
                        <div className="resident-modal-header">
                            <div>
                                <h2>
                                    {modalMode === "create"
                                        ? "Thêm nhân khẩu"
                                        : modalMode === "edit"
                                            ? "Chỉnh sửa hồ sơ"
                                            : "Thông tin nhân khẩu"}
                                </h2>
                                <p>Thông tin hồ sơ nhân khẩu</p>
                                {errorForm && <p className="resident-error" role="alert">{errorForm}</p>}
                            </div>

                            <button onClick={closeModal} aria-label="Đóng">
                                <X size={21} />
                            </button>
                        </div>

                        {modalMode === "detail" && selectedResident ? (
                            <div className="resident-detail">
                                <div className="resident-detail-title">
                                    <h3>{selectedResident.fullName}</h3>
                                    <span>{selectedResident.residentCode}</span>
                                </div>

                                <div className="resident-detail-grid">
                                    <Detail label="Ngày sinh" value={formatDate(selectedResident.birthDate)} />
                                    <Detail label="Tuổi" value={calculateAge(selectedResident.birthDate)} />
                                    <Detail label="Giới tính" value={labelOf(GENDER_LABELS, selectedResident.gender)} />
                                    <Detail label="Số CCCD" value={selectedResident.nationalId} />
                                    <Detail label="Dân tộc" value={selectedResident.ethnicity} />
                                    <Detail label="Quốc tịch" value={selectedResident.nationality} />
                                    <Detail label="Nghề nghiệp" value={selectedResident.occupation} />
                                    <Detail label="Nơi làm việc" value={selectedResident.workplace} />
                                    <Detail label="Số điện thoại" value={selectedResident.phone} />
                                    <Detail label="Email" value={selectedResident.email} />
                                    <Detail label="Hôn nhân" value={labelOf(MARITAL_STATUS_LABELS, selectedResident.maritalStatus)} />
                                    <Detail
                                        label="Trạng thái"
                                        value={selectedResident.archivedAt
                                            ? RESIDENT_STATUS_LABELS.archived
                                            : labelOf(RESIDENT_STATUS_LABELS, selectedResident.status)}
                                    />
                                    {selectedResident.archivedAt && (
                                        <Detail
                                            label="Ngày lưu trữ"
                                            value={formatDate(selectedResident.archivedAt.slice(0, 10))}
                                        />
                                    )}
                                    <Detail label="Quê quán" value={selectedResident.placeOfOrigin} />
                                    <Detail label="Nơi sinh" value={selectedResident.placeOfBirth} />
                                    <Detail label="Địa chỉ thường trú" value={selectedResident.permanentAddress} />
                                    <Detail label="Địa chỉ tạm trú" value={selectedResident.temporaryAddress} />
                                </div>

                                <section className="resident-household-section">
                                    <div className="resident-household-heading">
                                        <div>
                                            <h3>Thông tin hộ gia đình</h3>
                                            <p>Tra cứu hộ hiện tại và lịch sử tham gia hộ của nhân khẩu.</p>
                                        </div>
                                    </div>

                                    {householdInfoLoading ? (
                                        <p className="resident-household-empty">Đang tra cứu thông tin hộ gia đình...</p>
                                    ) : householdInfo?.hasMultipleCurrentHouseholds ? (
                                        <div className="resident-household-warning">
                                            Phát hiện nhân khẩu đang có nhiều hơn một tư cách thành viên hộ còn hiệu lực. Cần kiểm tra dữ liệu hộ gia đình.
                                        </div>
                                    ) : householdInfo?.currentHousehold ? (
                                        <div className="resident-current-household">
                                            <div className="resident-current-household-title">
                                                <strong>Hộ hiện tại: {householdInfo.currentHousehold.householdCode}</strong>
                                                <span className="resident-household-current-badge">Đang thuộc hộ</span>
                                            </div>
                                            <div className="resident-household-grid">
                                                <Detail label="Địa chỉ" value={householdInfo.currentHousehold.address} />
                                                <Detail label="Thôn" value={householdInfo.currentHousehold.hamlet} />
                                                <Detail label="Quan hệ với chủ hộ" value={householdInfo.currentHousehold.isHead ? "Chủ hộ" : householdInfo.currentHousehold.relationship} />
                                                <Detail label="Ngày vào hộ" value={formatDate(householdInfo.currentHousehold.startDate)} />
                                            </div>
                                        </div>
                                    ) : (
                                        <p className="resident-household-empty">
                                            {selectedResident.archivedAt
                                                ? "Hồ sơ đã lưu trữ, hiện không có hộ gia đình đang liên kết."
                                                : "Nhân khẩu hiện chưa thuộc hộ gia đình nào đang hoạt động."}
                                        </p>
                                    )}

                                    <h4>Lịch sử hộ gia đình</h4>
                                    {householdInfo?.history.length ? (
                                        <div className="resident-household-history-wrapper">
                                            <table className="resident-household-history">
                                                <thead><tr><th>Mã hộ</th><th>Địa chỉ</th><th>Quan hệ</th><th>Từ ngày</th><th>Đến ngày</th><th>Trạng thái</th></tr></thead>
                                                <tbody>
                                                    {householdInfo.history.map((item) => (
                                                        <tr key={item.membershipId}>
                                                            <td><strong>{item.householdCode}</strong></td>
                                                            <td>{item.address || "—"}</td>
                                                            <td>{item.isHead ? "Chủ hộ" : item.relationship}</td>
                                                            <td>{formatDate(item.startDate)}</td>
                                                            <td>{item.endDate ? formatDate(item.endDate) : "—"}</td>
                                                            <td>{item.isCurrent ? "Hiện tại" : "Đã kết thúc"}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <p className="resident-household-empty">Chưa có lịch sử tham gia hộ gia đình.</p>
                                    )}
                                </section>

                                <div className="resident-modal-actions">
                                    <button className="resident-secondary-btn" onClick={closeModal}>
                                        Đóng
                                    </button>
                                    {!selectedResident.archivedAt ? (
                                        <button className="resident-primary-btn" onClick={() => openEdit(selectedResident)}>
                                            <Pencil size={16} /> Chỉnh sửa
                                        </button>
                                    ) : (
                                        <button className="resident-primary-btn" onClick={() => restoreArchivedResident(selectedResident)}>
                                            <ArchiveRestore size={16} /> Khôi phục hồ sơ
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <form className="resident-form" onSubmit={saveResident}>
                                <div className="resident-form-section">
                                    <h3>Thông tin cơ bản</h3>

                                    <div className="resident-form-grid">
                                        <Field label="Họ và tên" required>
                                            <input
                                                required
                                                value={form.fullName}
                                                onChange={(e) => updateField("fullName", e.target.value)}
                                                placeholder="Nhập họ và tên"
                                            />
                                        </Field>

                                        <Field label="Ngày sinh">
                                            <input
                                                type="date"
                                                value={form.birthDate ?? ""}
                                                onChange={(e) => updateField("birthDate", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Giới tính">
                                            <select
                                                value={form.gender ?? "male"}
                                                onChange={(e) => updateField("gender", e.target.value as Gender)}
                                            >
                                                <option value="male">Nam</option>
                                                <option value="female">Nữ</option>
                                                <option value="other">Khác</option>
                                            </select>
                                        </Field>

                                        <Field label="Tình trạng hôn nhân">
                                            <select
                                                value={form.maritalStatus ?? "single"}
                                                onChange={(e) => updateField("maritalStatus", e.target.value as MaritalStatus)}
                                            >
                                                <option value="single">Độc thân</option>
                                                <option value="married">Đã kết hôn</option>
                                                <option value="divorced">Đã ly hôn</option>
                                                <option value="widowed">Góa</option>
                                                <option value="other">Khác</option>
                                            </select>
                                        </Field>

                                        <Field label="Số CCCD">
                                            <input
                                                maxLength={12}
                                                inputMode="numeric"
                                                value={form.nationalId ?? ""}
                                                onChange={(e) => updateField("nationalId", e.target.value.replace(/\D/g, ""))}
                                                placeholder="12 chữ số"
                                            />
                                        </Field>

                                        <Field label="Ngày cấp CCCD">
                                            <input
                                                type="date"
                                                value={form.nationalIdIssueDate ?? ""}
                                                onChange={(e) => updateField("nationalIdIssueDate", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Nơi cấp CCCD">
                                            <input
                                                value={form.nationalIdIssuePlace ?? ""}
                                                onChange={(e) => updateField("nationalIdIssuePlace", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Dân tộc">
                                            <input
                                                value={form.ethnicity ?? ""}
                                                onChange={(e) => updateField("ethnicity", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Quốc tịch">
                                            <input
                                                value={form.nationality ?? ""}
                                                onChange={(e) => updateField("nationality", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Tôn giáo">
                                            <input
                                                value={form.religion ?? ""}
                                                onChange={(e) => updateField("religion", e.target.value)}
                                            />
                                        </Field>
                                    </div>
                                </div>

                                <div className="resident-form-section">
                                    <h3>Thông tin cư trú và liên hệ</h3>

                                    <div className="resident-form-grid">
                                        <Field label="Quê quán">
                                            <input
                                                value={form.placeOfOrigin ?? ""}
                                                onChange={(e) => updateField("placeOfOrigin", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Nơi sinh">
                                            <input
                                                value={form.placeOfBirth ?? ""}
                                                onChange={(e) => updateField("placeOfBirth", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Địa chỉ thường trú" wide>
                                            <input
                                                value={form.permanentAddress ?? ""}
                                                onChange={(e) => updateField("permanentAddress", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Địa chỉ tạm trú" wide>
                                            <input
                                                value={form.temporaryAddress ?? ""}
                                                onChange={(e) => updateField("temporaryAddress", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Số điện thoại">
                                            <input
                                                value={form.phone ?? ""}
                                                onChange={(e) => updateField("phone", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Email">
                                            <input
                                                type="email"
                                                value={form.email ?? ""}
                                                onChange={(e) => updateField("email", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Nghề nghiệp">
                                            <input
                                                value={form.occupation ?? ""}
                                                onChange={(e) => updateField("occupation", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Nơi làm việc">
                                            <input
                                                value={form.workplace ?? ""}
                                                onChange={(e) => updateField("workplace", e.target.value)}
                                            />
                                        </Field>

                                        <Field label="Trạng thái cư trú">
                                            <input
                                                value={RESIDENT_STATUS_LABELS[form.status as keyof typeof RESIDENT_STATUS_LABELS] || "Đang cư trú"}
                                                disabled
                                                readOnly
                                            />
                                            <small className="resident-field-hint">
                                                Trạng thái được cập nhật tự động khi ghi nhận chuyển đi hoặc khai tử.
                                            </small>
                                        </Field>
                                    </div>
                                </div>

                                <div className="resident-form-section">
                                    <h3>Ghi chú</h3>
                                    <textarea
                                        rows={3}
                                        value={form.notes ?? ""}
                                        onChange={(e) => updateField("notes", e.target.value)}
                                        placeholder="Thông tin bổ sung..."
                                    />
                                </div>

                                <div className="resident-modal-actions">
                                    <button
                                        type="button"
                                        className="resident-secondary-btn"
                                        onClick={closeModal}
                                    >
                                        Hủy
                                    </button>
                                    <button type="submit" className="resident-primary-btn" disabled={saving}>
                                        {saving ? "Đang lưu..." : modalMode === "create" ? "Thêm nhân khẩu" : "Lưu thay đổi"}
                                    </button>
                                </div>
                            </form>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}

function getErrorMessage(error: unknown, fallback: string): string {
    if (typeof error === "object" && error !== null && "response" in error) {
        const response = (error as { response?: { data?: { message?: string } } }).response;
        if (response?.data?.message) return response.data.message;
    }
    if (error instanceof Error) return error.message;
    return fallback;
}

function Field({
    label,
    required,
    wide,
    children,
}: {
    label: string;
    required?: boolean;
    wide?: boolean;
    children: React.ReactNode;
}) {
    return (
        <label className={`resident-field ${wide ? "wide" : ""}`}>
            <span>
                {label} {required && <b>*</b>}
            </span>
            {children}
        </label>
    );
}

function Detail({
    label,
    value,
}: {
    label: string;
    value?: string | null;
}) {
    return (
        <div className="resident-detail-item">
            <span>{label}</span>
            <strong>{value || "Chưa cập nhật"}</strong>
        </div>
    );
}
