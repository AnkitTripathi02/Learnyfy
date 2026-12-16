import { FormEvent, useCallback, useEffect, useState } from "react";
import { FaBookmark, FaRegBookmark, FaThumbsUp } from "react-icons/fa";
import {
  createLessonQuestion,
  createLessonReply,
  getLessonDiscussions,
  getLessonPersonalization,
  saveLessonPersonalization,
  toggleDiscussionVote,
  type DiscussionThread,
  type LessonPersonalization,
} from "../../api/lessonLearningApi";

interface LessonLearningPanelProps {
  lessonId: string;
  isEnrolled: boolean;
}

const initialPersonalization: LessonPersonalization = {
  note: "",
  is_bookmarked: false,
};

const LessonLearningPanel = ({
  lessonId,
  isEnrolled,
}: LessonLearningPanelProps) => {
  const [personalization, setPersonalization] =
    useState<LessonPersonalization>(initialPersonalization);
  const [threads, setThreads] = useState<DiscussionThread[]>([]);
  const [question, setQuestion] = useState("");
  const [replies, setReplies] = useState<Record<number, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadThreads = useCallback(async () => {
    const rows = await getLessonDiscussions(lessonId);
    setThreads(rows);
  }, [lessonId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    Promise.all([
      getLessonPersonalization(lessonId),
      getLessonDiscussions(lessonId),
    ])
      .then(([tools, discussionRows]) => {
        if (!active) return;
        setPersonalization(tools);
        setThreads(discussionRows);
      })
      .catch((loadError: unknown) => {
        console.error("Failed to load lesson tools:", loadError);
        if (active) {
          setError("Could not load this lesson's notes and discussion.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [lessonId]);

  const saveTools = async (next: LessonPersonalization) => {
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const saved = await saveLessonPersonalization(lessonId, next);
      setPersonalization(saved);
      setSuccess("Lesson tools saved.");
    } catch (saveError: unknown) {
      console.error("Failed to save lesson tools:", saveError);
      setError("Could not save your lesson tools. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleQuestion = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = question.trim();
    if (!content) return;
    setSaving(true);
    setError("");
    try {
      await createLessonQuestion(lessonId, content);
      setQuestion("");
      await loadThreads();
    } catch (questionError: unknown) {
      console.error("Failed to post lesson question:", questionError);
      setError("Could not post your question. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleReply = async (
    event: FormEvent<HTMLFormElement>,
    discussionId: number
  ) => {
    event.preventDefault();
    const content = (replies[discussionId] || "").trim();
    if (!content) return;
    setSaving(true);
    setError("");
    try {
      await createLessonReply(lessonId, discussionId, content);
      setReplies((current) => ({ ...current, [discussionId]: "" }));
      await loadThreads();
    } catch (replyError: unknown) {
      console.error("Failed to post lesson reply:", replyError);
      setError("Could not post your reply. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleVote = async (discussionId: number) => {
    setError("");
    try {
      await toggleDiscussionVote(lessonId, discussionId);
      await loadThreads();
    } catch (voteError: unknown) {
      console.error("Failed to vote on lesson discussion:", voteError);
      setError("Could not update your vote. Please try again.");
    }
  };

  if (!isEnrolled) return null;

  return (
    <section className="mt-10 space-y-6 rounded-3xl border border-white/10 bg-[#151322] p-5 sm:p-7">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-indigo-300">
          Your learning space
        </p>
        <h3 className="mt-2 text-2xl font-bold text-white">
          Notes & lesson discussion
        </h3>
        <p className="mt-1 text-sm text-gray-400">
          Your notes are private. Questions and replies are visible to learners enrolled in this course.
        </p>
      </header>

      {error && <p role="alert" className="rounded-xl bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
      {success && <p role="status" className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-300">{success}</p>}

      <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="font-semibold text-white">My lesson notes</h4>
            <p className="mt-1 text-xs text-gray-500">Only you can see these notes.</p>
          </div>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void saveTools({
              ...personalization,
              is_bookmarked: !personalization.is_bookmarked,
            })}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-400/25 px-4 py-2 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/10 disabled:opacity-50"
          >
            {personalization.is_bookmarked ? <FaBookmark /> : <FaRegBookmark />}
            {personalization.is_bookmarked ? "Bookmarked" : "Bookmark lesson"}
          </button>
        </div>
        <textarea
          value={personalization.note}
          onChange={(event) => setPersonalization((current) => ({
            ...current,
            note: event.target.value,
          }))}
          maxLength={20000}
          rows={4}
          placeholder="Write a private note about this lesson..."
          className="mt-4 w-full resize-y rounded-xl border border-white/10 bg-[#100e1a] p-4 text-sm text-white outline-none placeholder:text-gray-600 focus:border-indigo-400/50"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-xs text-gray-600">{personalization.note.length}/20000</span>
          <button
            type="button"
            disabled={saving || loading}
            onClick={() => void saveTools(personalization)}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save note"}
          </button>
        </div>
      </div>

      <div>
        <div className="mb-4">
          <h4 className="font-semibold text-white">Questions & answers</h4>
          <p className="mt-1 text-xs text-gray-500">Ask about this lesson or help another learner.</p>
        </div>
        <form onSubmit={handleQuestion} className="flex flex-col gap-3 sm:flex-row">
          <input
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            maxLength={5000}
            placeholder="What would you like to ask?"
            aria-label="Ask a lesson question"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#100e1a] px-4 py-3 text-sm text-white outline-none placeholder:text-gray-600 focus:border-indigo-400/50"
          />
          <button
            type="submit"
            disabled={saving || !question.trim()}
            className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
          >
            Post question
          </button>
        </form>

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-500">Loading discussion...</p>
        ) : threads.length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-gray-500">
            No questions yet. Start the lesson discussion.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {threads.map((thread) => (
              <article key={thread.id} className="rounded-2xl border border-white/10 bg-white/[0.025] p-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-white">{thread.author}</p>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-300">{thread.content}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleVote(thread.id)}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-xs ${thread.voted ? "bg-indigo-500/20 text-indigo-200" : "bg-white/5 text-gray-400 hover:text-white"}`}
                    aria-label="Vote for question"
                  >
                    <FaThumbsUp /> {thread.vote_count}
                  </button>
                </div>

                {thread.replies.map((reply) => (
                  <div
                    key={reply.id}
                    className={`mt-4 rounded-xl border p-4 ${reply.is_instructor_answer ? "border-emerald-400/30 bg-emerald-500/[0.06]" : "border-white/5 bg-black/10"}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-semibold text-gray-300">{reply.author}</p>
                      {reply.is_instructor_answer && (
                        <span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold uppercase text-emerald-300">
                          Instructor answer
                        </span>
                      )}
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-gray-300">{reply.content}</p>
                    <button
                      type="button"
                      onClick={() => void handleVote(reply.id)}
                      className={`mt-3 inline-flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs ${reply.voted ? "bg-indigo-500/20 text-indigo-200" : "bg-white/5 text-gray-400 hover:text-white"}`}
                      aria-label="Vote for reply"
                    >
                      <FaThumbsUp /> {reply.vote_count}
                    </button>
                  </div>
                ))}

                <form onSubmit={(event) => void handleReply(event, thread.id)} className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    value={replies[thread.id] || ""}
                    onChange={(event) => setReplies((current) => ({
                      ...current,
                      [thread.id]: event.target.value,
                    }))}
                    maxLength={5000}
                    placeholder="Write a reply..."
                    aria-label={`Reply to ${thread.author}`}
                    className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#100e1a] px-3 py-2.5 text-sm text-white outline-none placeholder:text-gray-600 focus:border-indigo-400/50"
                  />
                  <button
                    type="submit"
                    disabled={saving || !(replies[thread.id] || "").trim()}
                    className="rounded-xl border border-white/10 px-4 py-2.5 text-sm font-semibold text-gray-200 transition hover:bg-white/5 disabled:opacity-50"
                  >
                    Reply
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default LessonLearningPanel;
