import { FormEvent, useCallback, useEffect, useState } from "react";
import { FaComments, FaFilter } from "react-icons/fa";
import {
  createLessonReply,
  getAdminDiscussions,
  type DiscussionThread,
} from "../../../api/lessonLearningApi";

const AdminDiscussions = () => {
  const [threads, setThreads] = useState<DiscussionThread[]>([]);
  const [unansweredOnly, setUnansweredOnly] = useState(true);
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const loadThreads = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setThreads(await getAdminDiscussions(unansweredOnly));
    } catch (loadError: unknown) {
      console.error("Failed to load admin discussions:", loadError);
      setError("Could not load course discussions. Please refresh and try again.");
    } finally {
      setLoading(false);
    }
  }, [unansweredOnly]);

  useEffect(() => {
    void loadThreads();
  }, [loadThreads]);

  const handleReply = async (
    event: FormEvent<HTMLFormElement>,
    thread: DiscussionThread
  ) => {
    event.preventDefault();
    const content = (replies[thread.id] || "").trim();
    if (!content) return;
    setSavingId(thread.id);
    setError("");
    try {
      await createLessonReply(thread.lesson_id, thread.id, content, true);
      setReplies((current) => ({ ...current, [thread.id]: "" }));
      await loadThreads();
    } catch (replyError: unknown) {
      console.error("Failed to answer lesson question:", replyError);
      setError("Could not post the instructor answer. Please try again.");
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6 text-white">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="rounded-xl bg-indigo-500/15 p-3 text-xl text-indigo-300">
            <FaComments />
          </span>
          <div>
            <h1 className="text-3xl font-bold">Lesson discussions</h1>
            <p className="mt-1 text-sm text-slate-400">
              Review questions from every course and answer as the instructor.
            </p>
          </div>
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-[#161122] px-4 py-3 text-sm text-slate-300">
          <FaFilter className="text-indigo-300" />
          <input
            type="checkbox"
            checked={unansweredOnly}
            onChange={(event) => setUnansweredOnly(event.target.checked)}
            className="accent-indigo-500"
          />
          Unanswered only
        </label>
      </header>

      {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-4 text-sm text-rose-300">{error}</p>}

      {loading ? (
        <div className="rounded-2xl border border-white/10 bg-[#161122] p-10 text-center text-sm text-slate-400">
          Loading discussions...
        </div>
      ) : threads.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 bg-[#161122] p-10 text-center">
          <p className="font-semibold text-white">No discussions found</p>
          <p className="mt-1 text-sm text-slate-400">
            {unansweredOnly ? "All course questions have an instructor answer." : "Students have not posted any lesson questions yet."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {threads.map((thread) => (
            <article key={thread.id} className="rounded-2xl border border-white/10 bg-[#161122] p-5 shadow-lg">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-indigo-500/10 px-3 py-1 font-semibold text-indigo-200">
                  {thread.course_title}
                </span>
                <span className="rounded-full bg-white/5 px-3 py-1 text-slate-300">
                  {thread.lesson_title}
                </span>
                <span className="text-slate-500">Asked by {thread.author}</span>
                <span className="ml-auto text-slate-500">{thread.vote_count} votes</span>
              </div>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-200">{thread.content}</p>

              {thread.replies.map((reply) => (
                <div
                  key={reply.id}
                  className={`mt-4 rounded-xl border p-4 ${reply.is_instructor_answer ? "border-emerald-400/25 bg-emerald-500/[0.05]" : "border-white/5 bg-black/10"}`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-300">{reply.author}</span>
                    {reply.is_instructor_answer && (
                      <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300">
                        Instructor answer
                      </span>
                    )}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">{reply.content}</p>
                </div>
              ))}

              <form onSubmit={(event) => void handleReply(event, thread)} className="mt-5 flex flex-col gap-3 sm:flex-row">
                <input
                  value={replies[thread.id] || ""}
                  onChange={(event) => setReplies((current) => ({
                    ...current,
                    [thread.id]: event.target.value,
                  }))}
                  maxLength={5000}
                  placeholder="Write an instructor answer..."
                  aria-label="Instructor answer"
                  className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#100e1a] px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-indigo-400/50"
                />
                <button
                  type="submit"
                  disabled={savingId === thread.id || !(replies[thread.id] || "").trim()}
                  className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                >
                  {savingId === thread.id ? "Posting..." : "Post instructor answer"}
                </button>
              </form>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminDiscussions;
