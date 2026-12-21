import {
  useEffect,
  useRef,
  useState,
  // type KeyboardEvent,
} from "react";
import { useDebouncedSearch } from "../../../../app/useDebouncedValue";
import { createFileRoute } from "@tanstack/react-router";
import { AsyncState } from "../../../../app/AsyncState";
import { useAnchoredMenu } from "../../../../app/useAnchoredMenu";
import { useDismiss } from "../../../../app/useDismiss";
import { useToast } from "../../../../app/toastContext";
import { formatAddedDate } from "../../../../app/adminMeters";
import {
  MeterFormModal,
  type MeterFormField,
  type MeterFormValues,
} from "../../../../app/MeterFormModal";
import {
  getConfirmObisError,
  getMeterIntegrationError,
  getObisCodeError,
  getObisCodeStatusError,
  getObisCodeUpdateError,
  getObisUploadError,
  useChangeObisCodeStatus,
  useConfirmObis,
  useCreateObisCode,
  useMeterIntegration,
  useObisCodes,
  // useRealTimeActions,
  useUpdateMeterIntegration,
  useUpdateObisCode,
  useUploadObisCodes,
  type CreateObisCodeInput,
  type MeterIntegration,
  // type MeterAction,
  type ObisCode,
  type ObisCodeStatus,
  type ObisUpload,
  type ObisUploadMode,
  type UploadObisCodesInput,
} from "../../../../features/admin-meters/adminMeterQueries";

export const Route = createFileRoute(
  "/admin/_admin/meter-integration/$meterId",
)({
  component: MeterViewPage,
});

type ObisFormValues = Required<CreateObisCodeInput>;
// type ObisFormField = keyof ObisFormValues;
type ObisFormField = keyof ObisFormValues | "profileItemObisCodes";
type ObisUploadField = keyof UploadObisCodesInput;
type ObisStatusField = "status" | "reason";
type ObisRealtimeInitial = {
  scaler?: string;
  unit?: string;
  multiplyBy?: string;
  actionType?: string;
  obisType?: string;
};

function MeterViewPage() {
  const { meterId } = Route.useParams();
  const meterQuery = useMeterIntegration(meterId);

  return (
    <AsyncState
      isPending={meterQuery.isPending}
      error={meterQuery.error}
      onRetry={() => void meterQuery.refetch()}
    >
      {meterQuery.data ? <MeterView meter={meterQuery.data} /> : null}
    </AsyncState>
  );
}

function MeterView({ meter }: { meter: MeterIntegration }) {
  const updateMeter = useUpdateMeterIntegration();
  const { showToast } = useToast();
  const [editOpen, setEditOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<MeterFormField | "class", string>>
  >({});

  const openEditModal = () => {
    updateMeter.reset();
    setFieldErrors({});
    setEditOpen(true);
  };

  const updateIntegration = async (data: MeterFormValues) => {
    setFieldErrors({});

    try {
      const integration = await updateMeter.mutateAsync({
        meterIntegrationId: meter.id,
        manufacturer: data.manufacturer,
        model: data.model,
        class: data.meterClass.toLowerCase().replaceAll("-", " "),
        category: data.category.toLowerCase().replaceAll("-", ""),
        protocol: data.protocol,
        multiplier: data.multiplier,
        authenticationType: data.authenticationType,
        description: data.description || undefined,
        hesStatus: data.hesStatus,
      });
      setEditOpen(false);
      showToast({
        title: "Meter integration updated",
        message: `${integration.manufacturer} ${integration.model} was updated.`,
        variant: "success",
      });
    } catch (error) {
      const apiError = getMeterIntegrationError(error);
      const { class: meterClassError, ...serverFields } = apiError.fields;
      const normalizedFields = {
        ...serverFields,
        ...(meterClassError ? { meterClass: meterClassError } : {}),
      };
      const nextFields =
        apiError.status === 409 && Object.keys(normalizedFields).length === 0
          ? {
              manufacturer:
                "This manufacturer and model combination already exists.",
              model: "This manufacturer and model combination already exists.",
            }
          : normalizedFields;
      setFieldErrors(nextFields);
      showToast({
        title:
          apiError.status === 409
            ? "Meter integration already exists"
            : apiError.message,
        message:
          [
            ...new Set(Object.values(nextFields)),
            apiError.requestId ? `Request ID: ${apiError.requestId}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
        variant: "error",
      });
    }
  };

  return (
    <div className="dash">
      <header className="dash-head">
        <h1 className="dash-title">Meter View</h1>
        <p className="dash-subtitle">Manage other meter information</p>
      </header>

      <div className="dash-tabs" role="tablist">
        <button
          type="button"
          className="dash-tab is-active"
          role="tab"
          aria-selected="true"
        >
          Summary
        </button>
      </div>

      <section className="meter-view-card">
        <div className="meter-view-id">
          <span className="meter-view-icon" aria-hidden="true">
            <GaugeIcon />
          </span>
          <div>
            <p className="meter-view-name">
              {meter.model}{" "}
              <span
                className={`code-badge${meter.status === "ACTIVE" ? " is-ok" : " is-error"}`}
              >
                {meter.status}
              </span>
            </p>
            <p className="meter-view-meta">{meter.manufacturer}</p>
            <p className="meter-view-meta">
              Date Added {formatIntegrationDate(meter.createdAt)}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn-neutral btn-icon"
          onClick={openEditModal}
        >
          Edit Info <PencilSquareIcon />
        </button>
      </section>

      <ObisPanel meterIntegrationId={meter.id} />

      {editOpen ? (
        <MeterFormModal
          title="Edit meter integration"
          submitLabel="Save changes"
          submittingLabel="Saving…"
          initial={{
            manufacturer: meter.manufacturer,
            category: formatIntegrationCategoryForForm(meter.category),
            meterClass: formatIntegrationClassForForm(meter.class),
            model: meter.model,
            protocol: meter.protocol,
            authenticationType: meter.authenticationType,
            description: meter.description ?? "",
            hesStatus: meter.hesStatus,
          }}
          isSubmitting={updateMeter.isPending}
          showDescription
          fieldErrors={fieldErrors}
          onFieldChange={(field) => {
            setFieldErrors((current) => {
              if (!current[field]) return current;
              const next = { ...current };
              delete next[field];
              return next;
            });
          }}
          onClose={() => {
            if (!updateMeter.isPending) setEditOpen(false);
          }}
          onSubmit={(values) => void updateIntegration(values)}
        />
      ) : null}
    </div>
  );
}

function formatIntegrationClassForForm(value: unknown) {
  if (typeof value !== "string") return "";

  const normalized = value.trim().toLowerCase().replaceAll(/[_-]+/g, " ");
  if (normalized === "single phase") return "Single-Phase";
  if (normalized === "three phase") return "Three-Phase";
  if (normalized === "md") return "MD";
  return value;
}

function formatIntegrationCategoryForForm(value: unknown) {
  if (typeof value !== "string") return "";

  const normalized = value
    .trim()
    .toLowerCase()
    .replaceAll(/[_\s-]+/g, "");
  if (normalized === "prepaid") return "Prepaid";
  if (normalized === "postpaid") return "Post-paid";
  return value;
}

function formatIntegrationDate(value: unknown) {
  if (typeof value !== "string") return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : formatAddedDate(date);
}

function getConfirmType(code: ObisCode): "REAL_TIME" | "PROFILE" {
  return (PROFILE_OBIS_ACTIONS as readonly string[]).includes(code.action)
    ? "PROFILE"
    : "REAL_TIME";
}

function readConfirmMessage(response: string | null | undefined) {
  if (!response) return undefined;
  try {
    const parsed = JSON.parse(response) as { message?: string };
    return parsed.message ?? response;
  } catch {
    return response;
  }
}

function ObisPanel({ meterIntegrationId }: { meterIntegrationId: string }) {
  const createObisCode = useCreateObisCode(meterIntegrationId);
  const updateObisCode = useUpdateObisCode(meterIntegrationId);
  const changeObisCodeStatus = useChangeObisCodeStatus(meterIntegrationId);
  const confirmObis = useConfirmObis(meterIntegrationId);
  const [confirmErrors, setConfirmErrors] = useState<{ meterNo?: string }>({});
  const uploadObisCodes = useUploadObisCodes(meterIntegrationId);
  const { showToast } = useToast();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<ObisCodeStatus | "">("");
  const [page, setPage] = useState(1);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [deprecating, setDeprecating] = useState<ObisCode | null>(null);
  const [confirming, setConfirming] = useState<ObisCode | null>(null);
  const [editing, setEditing] = useState<{
    code: ObisCode;
    mode: "realtime" | "profile";
  } | null>(null);
  const [viewing, setViewing] = useState<{
    code: ObisCode;
    mode: "realtime" | "profile";
  } | null>(null);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [addMode, setAddMode] = useState<"realtime" | "profile" | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<ObisFormField, string>>
  >({});
  const [uploadFieldErrors, setUploadFieldErrors] = useState<
    Partial<Record<ObisUploadField, string>>
  >({});
  const [statusFieldErrors, setStatusFieldErrors] = useState<
    Partial<Record<ObisStatusField, string>>
  >({});
  const [uploadResult, setUploadResult] = useState<ObisUpload | null>(null);

  // const { meterId } = Route.useParams();
  // const availableActions = useRealTimeActions(meterId).data;

  const deferredSearch = useDebouncedSearch(search);
  const codesQuery = useObisCodes(meterIntegrationId, {
    search: deferredSearch || undefined,
    status: status || undefined,
    page,
    limit: 50,
  });
  const codes = codesQuery.data?.items ?? [];
  const pagination = codesQuery.data?.pagination;

  const openAddModal = (mode: "realtime" | "profile") => {
    createObisCode.reset();
    updateObisCode.reset();
    setFieldErrors({});
    setAddMenuOpen(false);
    setAddMode(mode);
  };

  const openEditModal = (code: ObisCode, mode: "realtime" | "profile") => {
    updateObisCode.reset();
    setFieldErrors({});
    setOpenMenu(null);
    setEditing({ code, mode });
  };

  const openUploadModal = () => {
    uploadObisCodes.reset();
    setUploadFieldErrors({});
    setUploadResult(null);
    setUploadOpen(true);
  };

  const addCode = async (values: ObisFormValues) => {
    setFieldErrors({});

    try {
      const obisCode = await createObisCode.mutateAsync({
        action: values.action,
        code: values.code,
        obisType: "PROFILE",
        // ...(values.profileItems.length
        //   ? { profileItems: values.profileItems }
        //   : {}),
        ...(values.description ? { description: values.description } : {}),
        ...(values.scaler ? { scaler: values.scaler } : {}),
        ...(values.unit ? { unit: values.unit } : {}),
        ...(values.multiplyBy ? { multiplyBy: values.multiplyBy } : {}),
        ...(values.actionType ? { actionType: values.actionType } : {}),
      });
      setAddMode(null);
      showToast({
        title: "OBIS code added",
        message: `${obisCode.action} was added with status ${obisCode.status}.`,
        variant: "success",
      });
    } catch (error) {
      const apiError = getObisCodeError(error);
      const nextFieldErrors = apiError.fields as Partial<
        Record<ObisFormField, string>
      >;
      const fieldMessage = [...new Set(Object.values(apiError.fields))].join(
        " ",
      );
      setFieldErrors(nextFieldErrors);
      showToast({
        title: apiError.message,
        message:
          [
            fieldMessage,
            apiError.requestId ? `Request ID: ${apiError.requestId}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
        variant: "error",
      });
    } finally {
      createObisCode.reset();
    }
  };

  const uploadCodes = async (values: UploadObisCodesInput) => {
    setUploadFieldErrors({});

    try {
      const upload = await uploadObisCodes.mutateAsync(values);
      setUploadResult(upload);
      showToast({
        title: "OBIS codes uploaded",
        message: `${upload.created} created · ${upload.updated} updated · ${upload.failed} failed`,
        variant: upload.failed > 0 ? "info" : "success",
      });
    } catch (error) {
      const apiError = getObisUploadError(error);
      const nextFieldErrors = apiError.fields as Partial<
        Record<ObisUploadField, string>
      >;
      const fieldMessage = [...new Set(Object.values(apiError.fields))].join(
        " ",
      );
      setUploadFieldErrors(nextFieldErrors);
      showToast({
        title: apiError.message,
        message:
          [
            fieldMessage,
            apiError.requestId ? `Request ID: ${apiError.requestId}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
        variant: "error",
      });
    }
  };

  const editCode = async (values: ObisFormValues) => {
    if (!editing) return;
    setFieldErrors({});

    try {
      const obisCode = await updateObisCode.mutateAsync({
        obisCodeId: editing.code.id,
        action: values.action,
        code: values.code,
        obisType: values.obisType,
        // ...(editing.mode === 'profile'
        //   ? { profileItems: values.profileItems }
        //   : {}),
        ...(values.description ? { description: values.description } : {}),
        ...(values.scaler ? { scaler: values.scaler } : {}),
        ...(values.unit ? { unit: values.unit } : {}),
        ...(values.multiplyBy ? { multiplyBy: values.multiplyBy } : {}),
        ...(values.actionType ? { actionType: values.actionType } : {}),
      });
      setEditing(null);
      showToast({
        title: "OBIS code updated",
        message: `${obisCode.action} was updated successfully.`,
        variant: "success",
      });
    } catch (error) {
      const apiError = getObisCodeUpdateError(error);
      const fields = apiError.fields as Partial<Record<ObisFormField, string>>;
      setFieldErrors(fields);
      showToast({
        title: apiError.message,
        message:
          [
            [...new Set(Object.values(fields))].join(" "),
            apiError.requestId ? `Request ID: ${apiError.requestId}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
        variant: "error",
      });
    } finally {
      updateObisCode.reset();
    }
  };

  const updateCodeStatus = async (
    code: ObisCode,
    nextStatus: ObisCodeStatus,
    reason?: string,
  ) => {
    if (nextStatus === "DEPRECATED" && !reason?.trim()) {
      setStatusFieldErrors({
        reason: "Reason is required when deprecating an OBIS code.",
      });
      return;
    }

    setStatusFieldErrors({});
    try {
      await changeObisCodeStatus.mutateAsync({
        obisCodeId: code.id,
        status: nextStatus,
        ...(reason?.trim() ? { reason: reason.trim() } : {}),
      });
      setOpenMenu(null);
      setDeprecating(null);
      showToast({
        title:
          nextStatus === "ACTIVE"
            ? "OBIS code activated"
            : "OBIS code deprecated",
        message: `${code.action} is now ${nextStatus.toLowerCase()}.`,
        variant: "success",
      });
    } catch (error) {
      const apiError = getObisCodeStatusError(error);
      const fields = apiError.fields as Partial<
        Record<ObisStatusField, string>
      >;
      setStatusFieldErrors(fields);
      showToast({
        title: apiError.message,
        message:
          [
            [...new Set(Object.values(fields))].join(" "),
            apiError.requestId ? `Request ID: ${apiError.requestId}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
        variant: "error",
      });
    }
  };

  const confirmCode = async (code: ObisCode, meterNo: string) => {
    if (code.confirmation === "CONFIRMED") return;
    setConfirmErrors({});

    try {
      const result = await confirmObis.mutateAsync({
        meterSerial: meterNo,
        obisCode: code.code,
        type: getConfirmType(code),
        meterIntegrationId,
      });

      const detail = result.details.find((d) => d.obisCode === code.code);
      const confirmed = result.overallStatus === "CONFIRMED";

      if (confirmed) setConfirming(null);

      showToast({
        title: confirmed ? "OBIS confirmed" : "OBIS not confirmed",
        message:
          readConfirmMessage(detail?.response) ??
          `${code.action} status: ${result.overallStatus}.`,
        variant: confirmed ? "success" : "error",
      });
    } catch (error) {
      const apiError = getConfirmObisError(error);
      const fieldMessage = [...new Set(Object.values(apiError.fields))].join(
        " ",
      );

      if (apiError.status === 404 || Object.keys(apiError.fields).length > 0) {
        setConfirmErrors({
          meterNo: fieldMessage || "Meter not found. Check the meter number.",
        });
      }

      showToast({
        title: apiError.message,
        message:
          [
            fieldMessage,
            apiError.requestId ? `Request ID: ${apiError.requestId}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || undefined,
        variant: "error",
      });
    }
  };

  const isEmpty = !codesQuery.isPending && codes.length === 0;

  return (
    <section className="dash-panel">
      <div className="panel-head">
        <h2 className="panel-title">OBIS Code</h2>
        <div className="panel-actions">
          <button
            type="button"
            className="btn-neutral"
            onClick={openUploadModal}
          >
            Upload CSV <UploadIcon />
          </button>
          <AddObisDropdown
            isOpen={addMenuOpen}
            onToggle={() => setAddMenuOpen((current) => !current)}
            onClose={() => setAddMenuOpen(false)}
            onSelect={openAddModal}
          />
        </div>
      </div>

      <div className="dash-toolbar">
        <div className="table-search">
          <input
            type="search"
            placeholder="Search OBIS Code..."
            aria-label="Search OBIS codes"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
          />
          <SearchIcon />
        </div>
        <select
          className="filter-btn"
          aria-label="Filter OBIS codes by status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value as ObisCodeStatus | "");
            setPage(1);
          }}
        >
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="DEPRECATED">Deprecated</option>
        </select>
      </div>

      <AsyncState
        isPending={codesQuery.isPending}
        error={codesQuery.error}
        onRetry={() => void codesQuery.refetch()}
      >
        {isEmpty ? (
          <div className="meter-empty">
            <p className="meter-empty-text">No OBIS/action codes found.</p>
          </div>
        ) : (
          <>
            <div className="table-scroll" aria-busy={codesQuery.isFetching}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="col-check">
                      <input type="checkbox" aria-label="Select all rows" />
                    </th>
                    <th>S/N</th>
                    <th>OBIS Action</th>
                    <th>OBIS Code</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Created Date</th>
                    <th>Status</th>
                    <th>Confirmation</th>
                    <th>Response</th>
                    <th className="col-actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {codes.map((code, index) => (
                    <tr key={code.id}>
                      <td className="col-check">
                        <input
                          type="checkbox"
                          aria-label={`Select OBIS code ${index + 1}`}
                        />
                      </td>
                      <td>
                        {String(
                          ((pagination?.page ?? page) - 1) *
                            (pagination?.limit ?? 50) +
                            index +
                            1,
                        ).padStart(2, "0")}
                      </td>
                      <td>{code.action}</td>
                      <td>{code.code}</td>
                      <td>{code.obisType || "—"}</td>
                      <td className="cell-truncate">{code.description}</td>
                      <td>{formatAddedDate(new Date(code.createdAt))}</td>
                      <td>
                        <span
                          className={`code-badge${code.status === "ACTIVE" ? " is-ok" : " is-error"}`}
                        >
                          {code.status}
                        </span>
                      </td>
                      <td>
                        <span
                          className={`code-badge ${code.confirmation === "CONFIRMED" ? "is-confirmed" : code.confirmation === "UNCONFIRMED" ? "is-unconfirmed" : "is-error"}`}
                        >
                          {code.confirmation}
                        </span>
                      </td>
                      <td className="cell-truncate">
                        {code.response === null ? "No response" : code.response}
                      </td>
                      <td className="col-actions">
                        <ObisRowActions
                          isOpen={openMenu === code.id}
                          status={code.status}
                          isPending={
                            changeObisCodeStatus.isPending ||
                            updateObisCode.isPending
                          }
                          isConfirmed={code.confirmation === "CONFIRMED"}
                          onToggle={() =>
                            setOpenMenu((current) =>
                              current === code.id ? null : code.id,
                            )
                          }
                          onClose={() => setOpenMenu(null)}
                          onViewRealtime={() => {
                            setOpenMenu(null);
                            setViewing({ code, mode: "realtime" });
                          }}
                          onViewProfile={() => {
                            setOpenMenu(null);
                            setViewing({ code, mode: "profile" });
                          }}
                          onEditRealtime={() => openEditModal(code, "realtime")}
                          onEditProfile={() => openEditModal(code, "profile")}
                          onDeprecate={() => {
                            setOpenMenu(null);
                            changeObisCodeStatus.reset();
                            setStatusFieldErrors({});
                            setDeprecating(code);
                          }}
                          onConfirmObis={() => {
                            if (code.confirmation === "CONFIRMED") return;
                            setOpenMenu(null);
                            setStatusFieldErrors({});
                            setConfirming(code);
                          }}
                          onActivate={() =>
                            void updateCodeStatus(code, "ACTIVE")
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <nav className="pagination" aria-label="OBIS code pagination">
              <button
                type="button"
                className="page-nav"
                disabled={
                  (pagination?.page ?? page) <= 1 || codesQuery.isFetching
                }
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                Previous
              </button>
              <span className="page-gap">
                Page {pagination?.page ?? page} of {pagination?.totalPages ?? 1}
                {" · "}
                {pagination?.total ?? codes.length} total
              </span>
              <button
                type="button"
                className="page-nav"
                disabled={
                  (pagination?.page ?? page) >= (pagination?.totalPages ?? 1) ||
                  codesQuery.isFetching
                }
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </button>
            </nav>
          </>
        )}
      </AsyncState>

      {addMode === "realtime" ? (
        <ObisFormModal
          title="Add Real-time OBIS Code"
          submitLabel="Add OBIS"
          submittingLabel="Adding…"
          showRealtimeDetails
          isSubmitting={createObisCode.isPending}
          fieldErrors={fieldErrors}
          onFieldChange={(field) => {
            setFieldErrors((current) => {
              if (!current[field]) return current;
              const next = { ...current };
              delete next[field];
              return next;
            });
          }}
          onClose={() => {
            if (!createObisCode.isPending) setAddMode(null);
          }}
          onSubmit={addCode}
        />
      ) : null}

      {addMode === "profile" ? (
        <ObisFormModal
          title="Add Profile OBIS Code"
          submitLabel="Add OBIS"
          submittingLabel="Adding…"
          labelPrefix="Profile "
          showIntegratedActions={true}
          isSubmitting={createObisCode.isPending}
          fieldErrors={fieldErrors}
          onFieldChange={(field) => {
            setFieldErrors((current) => {
              if (!current[field]) return current;
              const next = { ...current };
              delete next[field];
              return next;
            });
          }}
          onClose={() => {
            if (!createObisCode.isPending) setAddMode(null);
          }}
          onSubmit={addCode}
        />
      ) : null}

      {editing?.mode === "realtime" && editing ? (
        <ObisFormModal
          title="Edit Real-time OBIS Code"
          submitLabel="Save Changes"
          submittingLabel="Saving…"
          showRealtimeDetails
          initial={{
            action: editing.code.action,
            code: editing.code.code,
            description: editing.code.description,
            scaler: editing.code.scaler ?? "",
            unit: editing.code.unit ?? "",
            multiplyBy: editing.code.multiplyBy ?? "",
            actionType: editing.code.actionType ?? "",
          }}
          isSubmitting={updateObisCode.isPending}
          fieldErrors={fieldErrors}
          onFieldChange={(field) => {
            setFieldErrors((current) => {
              if (!current[field]) return current;
              const next = { ...current };
              delete next[field];
              return next;
            });
          }}
          onClose={() => {
            if (!updateObisCode.isPending) setEditing(null);
          }}
          onSubmit={editCode}
        />
      ) : null}

      {editing?.mode === "profile" ? (
        <ObisFormModal
          title="Edit Profile OBIS Code"
          submitLabel="Save Changes"
          submittingLabel="Saving…"
          labelPrefix="Profile "
          initial={{
            action: editing.code.action,
            code: editing.code.code,
            description: editing.code.description,
            integratedActions: editing.code.profileItems ?? [],
          }}
          showIntegratedActions={true}
          isSubmitting={updateObisCode.isPending}
          fieldErrors={fieldErrors}
          onFieldChange={(field) => {
            setFieldErrors((current) => {
              if (!current[field]) return current;
              const next = { ...current };
              delete next[field];
              return next;
            });
          }}
          onClose={() => {
            if (!updateObisCode.isPending) setEditing(null);
          }}
          onSubmit={editCode}
        />
      ) : null}

      {uploadOpen ? (
        <ObisUploadModal
          isSubmitting={uploadObisCodes.isPending}
          fieldErrors={uploadFieldErrors}
          result={uploadResult}
          onFieldChange={(field) => {
            setUploadFieldErrors((current) => {
              if (!current[field]) return current;
              const next = { ...current };
              delete next[field];
              return next;
            });
          }}
          onClose={() => {
            if (!uploadObisCodes.isPending) setUploadOpen(false);
          }}
          onSubmit={uploadCodes}
        />
      ) : null}

      {deprecating ? (
        <DeprecateObisCodeModal
          code={deprecating}
          isSubmitting={changeObisCodeStatus.isPending}
          fieldErrors={statusFieldErrors}
          onReasonChange={() => {
            setStatusFieldErrors((current) => {
              if (!current.reason) return current;
              const next = { ...current };
              delete next.reason;
              return next;
            });
          }}
          onCancel={() => {
            if (!changeObisCodeStatus.isPending) setDeprecating(null);
          }}
          onConfirm={(reason) =>
            void updateCodeStatus(deprecating, "DEPRECATED", reason)
          }
        />
      ) : null}

      {confirming ? (
        <ConfirmObisModal
          code={confirming}
          isSubmitting={confirmObis.isPending}
          fieldErrors={confirmErrors}
          onFieldChange={() => setConfirmErrors({})}
          onCancel={() => {
            if (!confirmObis.isPending) {
              setConfirming(null);
              setConfirmErrors({});
            }
          }}
          onConfirm={(meterNo) => void confirmCode(confirming, meterNo)}
        />
      ) : null}

      {viewing ? (
        viewing.mode === "realtime" ? (
          <ViewRealtimeObisCodeModal
            code={viewing.code}
            onClose={() => setViewing(null)}
          />
        ) : (
          <ViewObisCodeModal
            code={viewing.code}
            onClose={() => setViewing(null)}
          />
        )
      ) : null}
    </section>
  );
}

function ViewObisCodeModal({
  code,
  onClose,
}: {
  code: ObisCode;
  onClose: () => void;
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  useDismiss(modalRef, onClose);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-obis-code-title"
    >
      <div className="modal view-modal" ref={modalRef}>
        <div className="modal-head">
          <div>
            <h2 id="view-obis-code-title" className="modal-title">
              View Profile OBIS Code
            </h2>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="view-grid">
            <div className="view-cell">
              <span className="view-label">OBIS Action</span>
              <span className="view-value">{code.action}</span>
            </div>
            <div className="view-cell">
              <span className="view-label">OBIS Code</span>
              <span className="view-value">
                <code>{code.code}</code>
              </span>
            </div>
            <div className="view-cell">
              <span className="view-label">OBIS Type</span>
              <span className="view-value">{code.obisType || "—"}</span>
            </div>
            <div className="view-cell">
              <span className="view-label">Linked Real-Time Code</span>
              <span className="view-value">
                {code.linkedRealTimeCodes?.map((c) => c.action).join(", ") ||
                  "—"}
              </span>
            </div>
          </div>

          <div className="view-grid">
            <div className="view-cell view-cell">
              <span className="view-label">Description</span>
              <span className="view-value">{code.description || "—"}</span>
            </div>
             <div className="view-cell view-cell">
              <span className="view-label">Response</span>
              <span className="view-value">{code.response || "—"}</span>
            </div>
          </div>

          {code.integratedRealTimeCodes &&
            code.integratedRealTimeCodes.length > 0 && (
              <div className="view-integrated">
                <span className="view-label">Integrated Real-time OBIS</span>
                <div className="view-integrated-box">
                  {code.integratedRealTimeCodes.map((item) => (
                    <div
                      className="view-integrated-row"
                      key={`${item.action}-${item.code}`}
                    >
                      <span className="view-integrated-action">
                        {item.action}
                      </span>
                      <span className="view-integrated-sep">:</span>
                      <code>{item.code}</code>
                    </div>
                  ))}
                </div>
              </div>
            )}

          <div className="modal-foot">
            <button type="button" className="btn-outline" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ViewRealtimeObisCodeModal({
  code,
  onClose,
}: {
  code: ObisCode;
  onClose: () => void;
}) {
  const modalRef = useRef<HTMLDivElement>(null);
  useDismiss(modalRef, onClose);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-obis-code-title"
    >
      <div className="modal view-modal" ref={modalRef}>
        <div className="modal-head">
          <div>
            <h2 id="view-obis-code-title" className="modal-title">
              View Real-time OBIS Code
            </h2>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="view-grid">
            <div className="view-cell">
              <span className="view-label">OBIS Action</span>
              <span className="view-value">{code.action}</span>
            </div>
            <div className="view-cell">
              <span className="view-label">OBIS Code</span>
              <span className="view-value">
                <code>{code.code}</code>
              </span>
            </div>
            <div className="view-cell">
              <span className="view-label">Scaler</span>
              <span className="view-value">{code.scaler || "—"}</span>
            </div>
            <div className="view-cell">
              <span className="view-label">Unit</span>
              <span className="view-value">{code.unit || "—"}</span>
            </div>
            <div className="view-cell">
              <span className="view-label">Multiply By</span>
              <span className="view-value">{code.multiplyBy || "—"}</span>
            </div>
            <div className="view-cell">
              <span className="view-label">Action Type</span>
              <span className="view-value">{code.actionType || "—"}</span>
            </div>
            <div className="view-cell">
              <span className="view-label">OBIS Type</span>
              <span className="view-value">{code.obisType || "—"}</span>
            </div>
            <div className="view-cell">
              <span className="view-label">Description</span>
              <span className="view-value">{code.description || "—"}</span>
            </div>
              <div className="view-cell">
              <span className="view-label">Response</span>
              <span className="view-value">{code.response || "—"}</span>
            </div>
          </div>

          <div className="modal-foot">
            <button type="button" className="btn-outline" onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ConfirmObisModal({
  code,
  isSubmitting,
  fieldErrors,
  onFieldChange,
  onCancel,
  onConfirm,
}: {
  code?: ObisCode;
  isSubmitting: boolean;
  fieldErrors?: Partial<Record<string, string>>;
  onFieldChange?: () => void;
  onCancel: () => void;
  onConfirm: (meterNo: string) => void;
}) {
  const [meterNo, setMeterNo] = useState("");
  const modalRef = useRef<HTMLDivElement>(null);

  useDismiss(modalRef, onCancel);

  const isAlreadyConfirmed = code?.confirmation === "CONFIRMED";
  const canConfirm = meterNo.trim().length > 0 && !isAlreadyConfirmed;

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-obis-title"
    >
      <div className="modal confirm-modal" ref={modalRef}>
        <div className="modal-head">
          <h2 id="confirm-obis-title" className="modal-title">
            Confirm OBIS
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          {fieldErrors?.meterNo ? (
            <p className="modal-field-error" role="alert">
              {fieldErrors.meterNo}
            </p>
          ) : null}

          <div className="modal-field">
            <label htmlFor="meter-no-input">Meter No.</label>
            <input
              id="meter-no-input"
              type="text"
              className="modal-input meter-input"
              placeholder="Enter meter number"
              value={meterNo}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors?.meterNo)}
              onChange={(e) => {
                setMeterNo(e.target.value);
                if (onFieldChange) onFieldChange();
              }}
            />
          </div>

          <div className="modal-foot">
            <button
              type="button"
              className="btn-outline"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary-blue"
              onClick={() => onConfirm(meterNo.trim())}
              disabled={!canConfirm || isSubmitting}
            >
              {isSubmitting ? "Confirming…" : "Confirm"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DeprecateObisCodeModal({
  code,
  isSubmitting,
  fieldErrors,
  onReasonChange,
  onCancel,
  onConfirm,
}: {
  code: ObisCode;
  isSubmitting: boolean;
  fieldErrors: Partial<Record<ObisStatusField, string>>;
  onReasonChange: () => void;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState("");
  const modalRef = useRef<HTMLDivElement>(null);
  useDismiss(modalRef, onCancel);

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deprecate-obis-code-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <div>
            <h2 id="deprecate-obis-code-title" className="modal-title">
              Deprecate OBIS code
            </h2>
            <p className="modal-subtitle">
              {code.action} will no longer be available for new operations.
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          {fieldErrors.status ? (
            <p className="modal-field-error" role="alert">
              {fieldErrors.status}
            </p>
          ) : null}
          <div className="modal-field">
            <label htmlFor="obis-deprecation-reason">
              Reason <span className="req">*</span>
            </label>
            <textarea
              id="obis-deprecation-reason"
              className="modal-input"
              rows={3}
              placeholder="Explain why this OBIS code is being deprecated"
              value={reason}
              aria-invalid={Boolean(fieldErrors.reason)}
              disabled={isSubmitting}
              onChange={(event) => {
                setReason(event.target.value);
                onReasonChange();
              }}
            />
            {fieldErrors.reason ? (
              <span className="modal-field-error" role="alert">
                {fieldErrors.reason}
              </span>
            ) : null}
          </div>
          <div className="modal-foot">
            <button
              type="button"
              className="btn-neutral"
              onClick={onCancel}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-danger-solid"
              onClick={() => onConfirm(reason)}
              disabled={isSubmitting}
            >
              {isSubmitting ? "Deprecating…" : "Deprecate"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ObisRowActions({
  isOpen,
  status,
  isPending,
  isConfirmed,
  onToggle,
  onClose,
  onViewRealtime,
  onViewProfile,
  onEditRealtime,
  onEditProfile,
  onDeprecate,
  onConfirmObis,
  onActivate,
}: {
  isOpen: boolean;
  status: ObisCodeStatus;
  isPending: boolean;
  isConfirmed: boolean;
  onToggle: () => void;
  onClose: () => void;
  onViewRealtime: () => void;
  onViewProfile: () => void;
  onEditRealtime: () => void;
  onEditProfile: () => void;
  onDeprecate: () => void;
  onConfirmObis: () => void;
  onActivate: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const editRef = useRef<HTMLDivElement>(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  useDismiss(ref, onClose, isOpen);
  useDismiss(viewRef, () => setViewOpen(false), viewOpen);
  useDismiss(editRef, () => setEditOpen(false), editOpen);
  const { anchorRef, menuStyle } = useAnchoredMenu(isOpen, 100);

  useEffect(() => {
    if (!isOpen) {
      setViewOpen(false);
      setEditOpen(false);
    }
  }, [isOpen]);

  return (
    <div className="row-actions" ref={ref}>
      <button
        type="button"
        ref={anchorRef}
        className="row-kebab"
        aria-label="OBIS code actions"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        <KebabIcon />
      </button>
      {isOpen ? (
        <div className="row-menu" style={menuStyle} role="menu">
          <div className="row-menu-group" ref={viewRef}>
            <button
              type="button"
              className="row-menu-item"
              role="menuitem"
              aria-expanded={viewOpen}
              onClick={() => setViewOpen((current) => !current)}
            >
              <EyeIcon /> View OBIS Code <ChevronRightIcon />
            </button>
            {viewOpen ? (
              <div className="row-menu row-menu-sub" role="menu">
                <button
                  type="button"
                  className="row-menu-item"
                  role="menuitem"
                  onClick={onViewRealtime}
                >
                  <ClockCheckIcon /> Real-time OBIS Code
                </button>
                <button
                  type="button"
                  className="row-menu-item"
                  role="menuitem"
                  onClick={onViewProfile}
                >
                  <ClockRewindIcon /> Profile OBIS Code
                </button>
              </div>
            ) : null}
          </div>
          <div className="row-menu-group" ref={editRef}>
            <button
              type="button"
              className="row-menu-item"
              role="menuitem"
              aria-expanded={editOpen}
              onClick={() => setEditOpen((current) => !current)}
              disabled={isPending}
            >
              <PencilIcon /> Edit OBIS Code <ChevronRightIcon />
            </button>
            {editOpen ? (
              <div className="row-menu row-menu-sub" role="menu">
                <button
                  type="button"
                  className="row-menu-item"
                  role="menuitem"
                  onClick={onEditRealtime}
                  disabled={isPending}
                >
                  <ClockCheckIcon /> Edit Real-time OBIS Code
                </button>
                <button
                  type="button"
                  className="row-menu-item"
                  role="menuitem"
                  onClick={onEditProfile}
                  disabled={isPending}
                >
                  <ClockRewindIcon /> Edit Profile OBIS Code
                </button>
              </div>
            ) : null}
          </div>
          {status === "ACTIVE" ? (
            <button
              type="button"
              className="row-menu-item"
              role="menuitem"
              onClick={onDeprecate}
              disabled={isPending}
            >
              <DeprecatedIcon /> Deprecate
            </button>
          ) : (
            <button
              type="button"
              className="row-menu-item"
              role="menuitem"
              onClick={onActivate}
              disabled={isPending}
            >
              <ActiveIcon /> Activate
            </button>
          )}

          {!isConfirmed && (
            <button
              type="button"
              className="row-menu-item"
              role="menuitem"
              onClick={onConfirmObis}
              disabled={isPending || isConfirmed}
            >
              <CheckSquareIcon /> Confirm OBIS
            </button>
          )}
        </div>
      ) : null}
    </div>
  );
}

function AddObisDropdown({
  isOpen,
  onToggle,
  onClose,
  onSelect,
}: {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (mode: "realtime" | "profile") => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, isOpen);
  const { anchorRef, menuStyle } = useAnchoredMenu(isOpen);

  return (
    <div className="add-obis-dropdown" ref={ref}>
      <button
        type="button"
        ref={anchorRef}
        className="btn-primary"
        aria-expanded={isOpen}
        onClick={onToggle}
      >
        Add OBIS Code <PlusIcon />
      </button>
      {isOpen ? (
        <div className="row-menu" style={menuStyle} role="menu">
          <button
            type="button"
            className="row-menu-item"
            role="menuitem"
            onClick={() => onSelect("realtime")}
          >
            <ClockCheckIcon /> Real-time OBIS Code
          </button>
          <button
            type="button"
            className="row-menu-item"
            role="menuitem"
            onClick={() => onSelect("profile")}
          >
            <ClockRewindIcon /> Profile OBIS Code
          </button>
        </div>
      ) : null}
    </div>
  );
}

function ObisUploadModal({
  isSubmitting,
  fieldErrors,
  result,
  onFieldChange,
  onClose,
  onSubmit,
}: {
  isSubmitting: boolean;
  fieldErrors: Partial<Record<ObisUploadField, string>>;
  result: ObisUpload | null;
  onFieldChange: (field: ObisUploadField) => void;
  onClose: () => void;
  onSubmit: (values: UploadObisCodesInput) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<ObisUploadMode>("append");
  const modalRef = useRef<HTMLDivElement>(null);
  useDismiss(modalRef, onClose);

  const chooseFile = (nextFile?: File) => {
    if (!nextFile) return;
    setFile(nextFile);
    onFieldChange("file");
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="obis-upload-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <div>
            <h2 id="obis-upload-title" className="modal-title">
              Upload OBIS/action codes
            </h2>
            <p className="modal-subtitle">
              Import a CSV file into this meter integration.
            </p>
          </div>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={isSubmitting}
          >
            <CloseIcon />
          </button>
        </div>

        {result ? (
          <ObisUploadResult upload={result} onClose={onClose} />
        ) : (
          <div className="modal-body">
            <div className="modal-field">
              <label htmlFor="obis-upload-mode">Upload mode</label>
              <select
                id="obis-upload-mode"
                className="modal-select"
                value={mode}
                aria-invalid={Boolean(fieldErrors.mode)}
                disabled={isSubmitting}
                onChange={(event) => {
                  setMode(event.target.value as ObisUploadMode);
                  onFieldChange("mode");
                }}
              >
                <option value="append">Append to existing codes</option>
                <option value="replace">Replace existing codes</option>
              </select>
              <span className="upload-mode-help">
                {mode === "append"
                  ? "Keep the current codes and add or update rows from this CSV."
                  : "Replace the current code set with the rows from this CSV."}
              </span>
              {fieldErrors.mode ? (
                <span className="modal-field-error" role="alert">
                  {fieldErrors.mode}
                </span>
              ) : null}
            </div>

            <div className="modal-field">
              <span className="upload-heading">CSV file</span>
              <label
                className="upload-zone"
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  if (!isSubmitting) chooseFile(event.dataTransfer.files[0]);
                }}
              >
                <input
                  className="upload-input"
                  type="file"
                  accept=".csv,text/csv"
                  disabled={isSubmitting}
                  onChange={(event) => chooseFile(event.target.files?.[0])}
                />
                <span className="upload-zone-icon" aria-hidden="true">
                  <UploadIcon />
                </span>
                <span className="upload-file-name">
                  {file?.name ?? "Choose a CSV file or drag it here"}
                </span>
                <span className="upload-file-status">
                  {file
                    ? `${Math.max(1, Math.ceil(file.size / 1024))} KB selected`
                    : "CSV files only"}
                </span>
              </label>
              {fieldErrors.file ? (
                <span className="modal-field-error" role="alert">
                  {fieldErrors.file}
                </span>
              ) : null}
            </div>

            <p className="upload-note">
              Expected columns: <code>action,code,description</code>. Every data
              row will be validated by the server.
            </p>

            <div className="modal-foot">
              <button
                type="button"
                className="btn-neutral"
                onClick={onClose}
                disabled={isSubmitting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={!file || isSubmitting}
                onClick={() => file && onSubmit({ file, mode })}
              >
                {isSubmitting ? "Uploading…" : "Upload codes"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ObisUploadResult({
  upload,
  onClose,
}: {
  upload: ObisUpload;
  onClose: () => void;
}) {
  return (
    <div className="modal-body">
      <div className="upload-result-head" role="status">
        <span
          className={`code-badge${upload.failed > 0 ? " is-error" : " is-ok"}`}
        >
          {upload.status}
        </span>
        <span>
          {upload.totalRows} rows processed in {upload.mode} mode
        </span>
      </div>

      <div className="upload-stats" aria-label="Upload counts">
        <div>
          <span>Total</span>
          <strong>{upload.totalRows}</strong>
        </div>
        <div>
          <span>Created</span>
          <strong>{upload.created}</strong>
        </div>
        <div>
          <span>Updated</span>
          <strong>{upload.updated}</strong>
        </div>
        <div>
          <span>Failed</span>
          <strong>{upload.failed}</strong>
        </div>
      </div>

      {upload.errors.length > 0 ? (
        <div>
          <h3 className="upload-heading">Row errors</h3>
          <div className="upload-errors">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Field</th>
                  <th>Message</th>
                </tr>
              </thead>
              <tbody>
                {upload.errors.map((error, index) => (
                  <tr key={`${error.row}-${error.field}-${index}`}>
                    <td>{error.row}</td>
                    <td>{error.field}</td>
                    <td>{error.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <p className="upload-success-note">All rows passed validation.</p>
      )}

      <div className="modal-foot modal-foot--end">
        <button type="button" className="btn-primary" onClick={onClose}>
          Done
        </button>
      </div>
    </div>
  );
}

export const PROFILE_OBIS_ACTIONS = [
  "Load Profile 1",
  "Load Profile 2",
  "Load Profile 3",
  "Daily Billing Data",
  "Daily Billing Energy",
  "Monthly Billing Data",
  "Monthly Billing Energy",
  "Standard Event logs",
  "Power grid Event logs",
  "Fraud Event logs",
  "Control Event logs",
  "Management Token Event logs",
  "Recharge Token Event logs",
] as const;

// interface TagInputProps {
//   tags: string[]
//   onChange: (tags: string[]) => void
//   disabled?: boolean
//   placeholder?: string
//   hasError?: boolean
// }

// const TagInput: React.FC<TagInputProps> = ({
//   tags,
//   onChange,
//   disabled,
//   placeholder = 'Type here...',
//   hasError,
// }) => {
//   const [inputValue, setInputValue] = useState('')

//   const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
//     if (e.key === 'Enter' || e.key === ',') {
//       e.preventDefault()
//       const trimmed = inputValue.trim()
//       if (trimmed && !tags.includes(trimmed)) {
//         onChange([...tags, trimmed])
//         setInputValue('')
//       }
//     } else if (e.key === 'Backspace' && !inputValue && tags.length > 0) {
//       onChange(tags.slice(0, -1))
//     }
//   }

//   const removeTag = (indexToRemove: number) => {
//     onChange(tags.filter((_, idx) => idx !== indexToRemove))
//   }

//   return (
//     <div className={`tag-input-container ${hasError ? 'has-error' : ''}`}>
//       <input
//         type="text"
//         className="tag-input-field"
//         placeholder={placeholder}
//         value={inputValue}
//         disabled={disabled}
//         onChange={(e) => setInputValue(e.target.value)}
//         onKeyDown={handleKeyDown}
//       />
//       <div className="tag-list">
//         {tags.map((tag, idx) => (
//           <span key={`${tag}-${idx}`} className="tag-chip">
//             <span className="tag-text">{tag}</span>
//             <button
//               type="button"
//               className="tag-remove-btn"
//               onClick={() => removeTag(idx)}
//               disabled={disabled}
//               aria-label={`Remove ${tag}`}
//             >
//               &times;
//             </button>
//           </span>
//         ))}
//       </div>
//     </div>
//   )
// }

export function ObisFormModal({
  title,
  submitLabel,
  submittingLabel,
  initial,
  isSubmitting,
  fieldErrors,
  onFieldChange,
  onClose,
  onSubmit,
  labelPrefix = "",
  showDescription = true,
  showRealtimeDetails = false,
  showIntegratedActions = false,
}: {
  title: string;
  submitLabel: string;
  submittingLabel: string;
  initial?: Pick<ObisFormValues, "action" | "code" | "description"> & {
    integratedActions?: string[] | string;
  } & ObisRealtimeInitial;
  isSubmitting: boolean;
  fieldErrors: Partial<Record<ObisFormField, string>>;
  onFieldChange: (field: ObisFormField) => void;
  onClose: () => void;
  onSubmit: (values: ObisFormValues) => void;
  labelPrefix?: string;
  showDescription?: boolean;
  showRealtimeDetails?: boolean;
  showIntegratedActions?: boolean;
}) {
  const [action, setAction] = useState(initial?.action ?? "");
  const [code, setCode] = useState(initial?.code ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [scaler, setScaler] = useState(initial?.scaler ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? "");
  const [multiplyBy, setMultiplyBy] = useState(initial?.multiplyBy ?? "");
  const [actionType, setActionType] = useState(initial?.actionType ?? "");

  // const [integratedActions, setIntegratedActions] = useState<string[]>(() => {
  //   if (Array.isArray(initial?.integratedActions)) {
  //     return initial.integratedActions
  //   }
  //   if (
  //     typeof initial?.integratedActions === 'string' &&
  //     initial.integratedActions.trim()
  //   ) {
  //     return initial.integratedActions
  //       .split(',')
  //       .map((v) => v.trim())
  //       .filter(Boolean)
  //   }
  //   return []
  // })

  const modalRef = useRef<HTMLDivElement>(null);
  useDismiss(modalRef, onClose);

  const canSubmit = action.trim() !== "" && code.trim() !== "";

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="obis-form-title"
    >
      <div className="modal" ref={modalRef}>
        <div className="modal-head">
          <h2 id="obis-form-title" className="modal-title">
            {title}
          </h2>
          <button
            type="button"
            className="modal-close"
            aria-label="Close"
            onClick={onClose}
            disabled={isSubmitting}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="modal-body">
          <div className="modal-field">
            <label htmlFor="obis-action">{labelPrefix}OBIS Action</label>

            {showIntegratedActions ? (
              <select
                id="obis-action"
                className="modal-input"
                value={action}
                disabled={isSubmitting}
                onChange={(e) => {
                  setAction(e.target.value);
                  onFieldChange("action");
                }}
                aria-invalid={Boolean(fieldErrors.action)}
              >
                <option value="" disabled>
                  Select OBIS Action
                </option>
                {initial?.action &&
                !(PROFILE_OBIS_ACTIONS as readonly string[]).includes(
                  initial.action,
                ) ? (
                  <option value={initial.action}>{initial.action}</option>
                ) : null}
                {PROFILE_OBIS_ACTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="obis-action"
                className="modal-input"
                placeholder="Enter OBIS action"
                value={action}
                disabled={isSubmitting}
                onChange={(e) => {
                  setAction(e.target.value);
                  onFieldChange("action");
                }}
                aria-invalid={Boolean(fieldErrors.action)}
              />
            )}

            {fieldErrors.action ? (
              <span className="modal-field-error" role="alert">
                {fieldErrors.action}
              </span>
            ) : null}
          </div>

          <div className="modal-field">
            <label>{labelPrefix}OBIS Code</label>
            <input
              className="modal-input"
              placeholder="Enter OBIS code"
              value={code}
              onChange={(e) => {
                setCode(e.target.value);
                onFieldChange("code");
              }}
              aria-invalid={Boolean(fieldErrors.code)}
              disabled={isSubmitting}
            />
            {fieldErrors.code ? (
              <span className="modal-field-error" role="alert">
                {fieldErrors.code}
              </span>
            ) : null}
          </div>

          {/* {showIntegratedActions ? (
            <div className="modal-field">
              <label>Integrated Profile Actions</label>
              <TagInput
                tags={integratedActions}
                disabled={isSubmitting}
                hasError={Boolean(fieldErrors.profileItemObisCodes)}
                onChange={(tags) => {
                  setIntegratedActions(tags)
                  onFieldChange('profileItemObisCodes')
                }}
              />
              {fieldErrors.profileItemObisCodes ? (
                <span className="modal-field-error" role="alert">
                  {fieldErrors.profileItemObisCodes}
                </span>
              ) : null}
            </div>
          ) : null} */}

          {showRealtimeDetails ? (
            <>
              <div className="modal-grid">
                <div className="modal-field">
                  <label>Scaler</label>
                  <input
                    className="modal-input"
                    placeholder="Enter scaler"
                    value={scaler}
                    onChange={(e) => setScaler(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
                <div className="modal-field">
                  <label>Unit</label>
                  <input
                    className="modal-input"
                    placeholder="Enter unit"
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    disabled={isSubmitting}
                  />
                </div>
              </div>
              <div className="modal-field">
                <label>Multiply By</label>
                <input
                  className="modal-input"
                  placeholder="Enter multiply by"
                  value={multiplyBy}
                  onChange={(e) => setMultiplyBy(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
              <div className="modal-field">
                <label>Action Type</label>
                <input
                  className="modal-input"
                  placeholder="Enter action type"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>
            </>
          ) : null}

          {showDescription ? (
            <div className="modal-field">
              <label>{labelPrefix}Description</label>
              <textarea
                className="modal-input"
                rows={3}
                placeholder="Describe this OBIS command"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  onFieldChange("description");
                }}
                aria-invalid={Boolean(fieldErrors.description)}
                disabled={isSubmitting}
              />
              {fieldErrors.description ? (
                <span className="modal-field-error" role="alert">
                  {fieldErrors.description}
                </span>
              ) : null}
            </div>
          ) : null}

          <div className="modal-foot">
            <button
              type="button"
              className="btn-neutral"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn-primary"
              disabled={!canSubmit || isSubmitting}
              onClick={() =>
                canSubmit &&
                onSubmit({
                  action: action.trim(),
                  code: code.trim(),
                  description: description.trim(),
                  // profileItems: showIntegratedActions ? integratedActions : [],
                  scaler: scaler.trim(),
                  unit: unit.trim(),
                  multiplyBy: multiplyBy.trim(),
                  actionType: actionType.trim(),
                  obisType: "PROFILE",
                })
              }
            >
              {isSubmitting ? submittingLabel : submitLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function GaugeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 12 16 8" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function ClockCheckIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
      <path d="m16 16 2 2 4-4" />
    </svg>
  );
}

function ClockRewindIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 5v5h5" />
      <path d="M3.5 9A9 9 0 1 1 3 12" />
      <path d="M12 8v4l3 2" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" />
      <path d="M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function KebabIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
    >
      <circle cx="12" cy="5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="19" r="1.6" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function DeprecatedIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 8.5 7 7" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  );
}

export function CheckSquareIcon() {
  return (
    <svg
      width={17}
      height={17}
      viewBox="0 0 17 17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.44922 8.19922L6.94922 10.6992L11.9492 5.69922M4.69922 15.6992H11.6992C13.0993 15.6992 13.7994 15.6992 14.3342 15.4267C14.8046 15.1871 15.1871 14.8046 15.4267 14.3342C15.6992 13.7994 15.6992 13.0994 15.6992 11.6992V4.69922C15.6992 3.29909 15.6992 2.59902 15.4267 2.06424C15.1871 1.59384 14.8046 1.21139 14.3342 0.971702C13.7994 0.699219 13.0994 0.699219 11.6992 0.699219H4.69922C3.29909 0.699219 2.59902 0.699219 2.06424 0.971702C1.59384 1.21139 1.21139 1.59384 0.971702 2.06424C0.699219 2.59902 0.699219 3.29909 0.699219 4.69922V11.6992C0.699219 13.0993 0.699219 13.7994 0.971702 14.3342C1.21139 14.8046 1.59384 15.1871 2.06424 15.4267C2.59902 15.6992 3.29909 15.6992 4.69922 15.6992Z" />
    </svg>
  );
}

function PencilSquareIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />
      <path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4Z" />
    </svg>
  );
}

function ActiveIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.5 2.3 2.3 4.7-5" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

// function CheckIcon() {
//   return (
//     <svg
//       width="14"
//       height="14"
//       viewBox="0 0 24 24"
//       fill="none"
//       stroke="currentColor"
//       strokeWidth="2.4"
//       strokeLinecap="round"
//       strokeLinejoin="round"
//       aria-hidden="true"
//     >
//       <path d="m5 13 4 4L19 7" />
//     </svg>
//   );
// }

// function ChevronDownIcon() {
//   return (
//     <svg
//       width="16"
//       height="16"
//       viewBox="0 0 24 24"
//       fill="none"
//       stroke="currentColor"
//       strokeWidth="2"
//       strokeLinecap="round"
//       strokeLinejoin="round"
//       aria-hidden="true"
//     >
//       <path d="m6 9 6 6 6-6" />
//     </svg>
//   );
// }

function ChevronRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}
