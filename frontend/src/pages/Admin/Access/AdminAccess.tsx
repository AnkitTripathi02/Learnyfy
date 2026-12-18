import { useEffect, useMemo, useState } from "react";
import { FaKey, FaSearch } from "react-icons/fa";
import Swal from "sweetalert2";
import {
  getCourseAccessRecords,
  setCourseAccess,
  type CourseAccessRecord,
} from "../../../api/adminAccessApi";

const AdminAccess = () => {
  const [records, setRecords] = useState<CourseAccessRecord[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadRecords = async () => {
    setLoading(true);
    setError("");
    try {
      setRecords(await getCourseAccessRecords());
    } catch (loadError: unknown) {
      console.error("Failed to load course access records:", loadError);
      setError("Could not load course access. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRecords();
  }, []);

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return records;
    return records.filter((record) =>
      [record.user_name, record.user_email, record.course_title]
        .some((value) => value.toLowerCase().includes(query))
    );
  }, [records, search]);

  const changeAccess = async (record: CourseAccessRecord) => {
    const nextActive = !record.is_active;
    const confirmation = await Swal.fire({
      icon: "warning",
      title: nextActive ? "Restore course access?" : "Pause course access?",
      text: `${record.user_name} · ${record.course_title}`,
      showCancelButton: true,
      confirmButtonText: nextActive ? "Restore access" : "Pause access",
      confirmButtonColor: nextActive ? "#2563eb" : "#dc2626",
      background: "#141f33",
      color: "#ffffff",
    });
    if (!confirmation.isConfirmed) return;

    setBusyId(record.id);
    try {
      await setCourseAccess(record.id, nextActive);
      await loadRecords();
    } catch (updateError: unknown) {
      console.error("Failed to update course access:", updateError);
      void Swal.fire({
        icon: "error",
        title: "Access not updated",
        text: "Could not update this student's course access. Please try again.",
        background: "#141f33",
        color: "#ffffff",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6 text-white">
      <header className="flex items-center gap-3">
        <span className="rounded-xl bg-blue-500/15 p-3 text-xl text-blue-300">
          <FaKey />
        </span>
        <div>
          <h1 className="text-3xl font-bold">Course access</h1>
          <p className="mt-1 text-sm text-slate-400">
            Pause or restore an enrolled student's access to a course.
          </p>
        </div>
      </header>

      <div className="relative max-w-lg">
        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search student or course..."
          className="admin-light-search w-full rounded-xl border border-white/10 bg-[#141f33] py-3 pl-11 pr-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-blue-400/50"
        />
      </div>

      {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-4 text-sm text-rose-300">{error}</p>}

      <div className="admin-light-table-shell overflow-hidden rounded-2xl border border-white/10 bg-[#141f33]">
        {loading ? (
          <p className="p-8 text-center text-sm text-slate-400">Loading course access...</p>
        ) : filteredRecords.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400">No enrollments found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="admin-light-table w-full min-w-[760px] text-left text-sm">
              <thead className="bg-white/[0.03] text-xs uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-5 py-4">Student</th>
                  <th className="px-5 py-4">Course</th>
                  <th className="px-5 py-4">Access</th>
                  <th className="px-5 py-4">Expires</th>
                  <th className="px-5 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {filteredRecords.map((record) => {
                  const expired = Boolean(
                    record.expires_at && new Date(record.expires_at) <= new Date()
                  );
                  const accessLabel = expired
                    ? "Expired"
                    : record.is_active
                      ? "Active"
                      : "Paused";
                  return (
                    <tr key={record.id}>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-white">{record.user_name}</p>
                        <p className="mt-1 text-xs text-slate-500">{record.user_email}</p>
                      </td>
                      <td className="px-5 py-4 text-slate-300">{record.course_title}</td>
                      <td className="px-5 py-4">
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${expired ? "bg-amber-500/10 text-amber-300" : record.is_active ? "bg-emerald-500/10 text-emerald-300" : "bg-rose-500/10 text-rose-300"}`}>
                          {accessLabel}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-400">
                        {record.expires_at ? new Date(record.expires_at).toLocaleDateString() : "Lifetime"}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          disabled={busyId === record.id || (expired && !record.is_active)}
                          onClick={() => void changeAccess(record)}
                          className={`rounded-lg px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${record.is_active ? "border border-rose-400/20 text-rose-300 hover:bg-rose-500/10" : "border border-emerald-400/20 text-emerald-300 hover:bg-emerald-500/10"}`}
                        >
                          {busyId === record.id
                            ? "Updating..."
                            : expired && !record.is_active
                              ? "Expired"
                              : record.is_active
                                ? "Pause access"
                                : "Restore access"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminAccess;
