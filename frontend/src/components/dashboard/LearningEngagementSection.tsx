import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { FaArrowRight, FaAward, FaBookOpen, FaFire } from "react-icons/fa";
import {
  getLearningEngagement,
  updateWeeklyGoal,
  type LearningEngagement,
} from "../../api/dashboardApi";

const LearningEngagementSection = () => {
  const [engagement, setEngagement] = useState<LearningEngagement | null>(null);
  const [weeklyTargetDraft, setWeeklyTargetDraft] = useState("5");
  const [isLoading, setIsLoading] = useState(true);
  const [isSavingGoal, setIsSavingGoal] = useState(false);
  const [error, setError] = useState("");
  const [goalMessage, setGoalMessage] = useState("");

  const loadEngagement = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const data = await getLearningEngagement();
      setEngagement(data);
      setWeeklyTargetDraft(String(data.weekly_goal.target));
    } catch (loadError) {
      console.error("Failed to load learning engagement", loadError);
      setError("Learning insights could not be loaded. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEngagement();
  }, [loadEngagement]);

  const handleGoalSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const target = Number(weeklyTargetDraft);
    if (!Number.isInteger(target) || target < 1) {
      setGoalMessage("Enter a whole number of at least 1 lesson.");
      return;
    }

    setIsSavingGoal(true);
    setGoalMessage("");
    try {
      const data = await updateWeeklyGoal(target);
      setEngagement(data);
      setWeeklyTargetDraft(String(data.weekly_goal.target));
      setGoalMessage("Weekly goal saved.");
    } catch (saveError) {
      console.error("Failed to save weekly learning goal", saveError);
      setGoalMessage("The weekly goal could not be saved. Please try again.");
    } finally {
      setIsSavingGoal(false);
    }
  };

  if (isLoading) {
    return (
      <section
        aria-label="Learning engagement"
        className="mt-6 grid animate-pulse gap-5 xl:grid-cols-3"
      >
        <div className="student-dashboard-card h-64 rounded-2xl" />
        <div className="student-dashboard-card h-64 rounded-2xl xl:col-span-2" />
        <div className="student-dashboard-card h-72 rounded-2xl xl:col-span-3" />
      </section>
    );
  }

  if (error || !engagement) {
    return (
      <section className="student-dashboard-empty-state mt-6 rounded-2xl border p-6 text-center">
        <p className="text-sm text-slate-700 dark:text-slate-200">
          {error || "Learning insights are unavailable."}
        </p>
        <button
          type="button"
          onClick={() => void loadEngagement()}
          className="mt-3 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Try again
        </button>
      </section>
    );
  }

  const progressWidth = Math.min(engagement.weekly_goal.progress_percent, 100);

  return (
    <div className="mt-6 space-y-5">
      <section className="grid gap-5 xl:grid-cols-3">
        <div className="student-dashboard-card rounded-2xl border p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-orange-100 text-orange-600 dark:bg-orange-400/10 dark:text-orange-300">
              <FaFire aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Learning streak
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Keep learning day by day
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-end gap-2">
            <span className="text-4xl font-bold text-slate-900 dark:text-white">
              {engagement.learning_streak.current_days}
            </span>
            <span className="pb-1 text-sm text-slate-600 dark:text-slate-400">
              day{engagement.learning_streak.current_days === 1 ? "" : "s"} in a row
            </span>
          </div>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Best streak: {engagement.learning_streak.best_days} day
            {engagement.learning_streak.best_days === 1 ? "" : "s"}
          </p>
        </div>

        <div className="student-dashboard-card rounded-2xl border p-5 sm:p-6 xl:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Weekly learning goal
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                {engagement.weekly_goal.completed}/{engagement.weekly_goal.target} lessons completed this week
              </p>
            </div>
            <form
              onSubmit={handleGoalSubmit}
              className="flex items-center gap-2"
            >
              <label
                htmlFor="weekly-lesson-goal"
                className="text-sm text-slate-600 dark:text-slate-300"
              >
                Target
              </label>
              <input
                id="weekly-lesson-goal"
                type="number"
                min="1"
                step="1"
                value={weeklyTargetDraft}
                onChange={(event) => setWeeklyTargetDraft(event.target.value)}
                className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-center text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-600 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="submit"
                disabled={isSavingGoal}
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingGoal ? "Saving..." : "Save"}
              </button>
            </form>
          </div>

          <div
            className="student-dashboard-progress-track mt-5 h-3 overflow-hidden rounded-full"
            role="progressbar"
            aria-label="Weekly lesson goal progress"
            aria-valuemin={0}
            aria-valuemax={engagement.weekly_goal.target}
            aria-valuenow={Math.min(
              engagement.weekly_goal.completed,
              engagement.weekly_goal.target
            )}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all"
              style={{ width: `${progressWidth}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Week starting {engagement.weekly_goal.week_starts_on} (UTC)
            </p>
            <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
              {engagement.weekly_goal.progress_percent}% complete
            </p>
          </div>
          {goalMessage && (
            <p
              role="status"
              className="mt-2 text-sm text-slate-700 dark:text-slate-300"
            >
              {goalMessage}
            </p>
          )}
        </div>
      </section>

      <section className="student-dashboard-card rounded-2xl border p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-400/10 dark:text-indigo-300">
            <FaAward aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Achievement badges
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Non-cash milestones earned through learning
            </p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {engagement.badges.map((badge) => (
            <div
              key={badge.code}
              className={`student-dashboard-stat rounded-xl border p-4 ${
                badge.earned ? "" : "opacity-60"
              }`}
            >
              <div
                className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                  badge.earned
                    ? "bg-amber-100 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
                    : "bg-slate-200 text-slate-500 dark:bg-slate-700 dark:text-slate-300"
                }`}
              >
                <FaAward aria-hidden="true" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                {badge.name}
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-600 dark:text-slate-400">
                {badge.description}
              </p>
              <p className="mt-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">
                {badge.earned ? "Earned" : "Locked"}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="student-dashboard-card rounded-2xl border p-5 sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Recommended courses
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Suggestions based on your learning history, course popularity, and recent additions.
            </p>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-700 transition hover:text-indigo-900 dark:text-indigo-300 dark:hover:text-indigo-200"
          >
            Browse all <FaArrowRight className="text-xs" />
          </Link>
        </div>

        {engagement.recommendations.length === 0 ? (
          <div className="student-dashboard-empty-state mt-5 rounded-xl border border-dashed px-4 py-8 text-center">
            <FaBookOpen className="mx-auto text-2xl text-indigo-500" />
            <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
              No course recommendations yet
            </p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Published courses will appear here as they become available.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {engagement.recommendations.map((course) => (
              <article
                key={course.id}
                className="student-dashboard-stat overflow-hidden rounded-xl border"
              >
                {course.thumbnail ? (
                  <img
                    src={course.thumbnail}
                    alt=""
                    loading="lazy"
                    className="h-36 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-36 items-center justify-center bg-indigo-100 text-3xl text-indigo-600 dark:bg-slate-800 dark:text-indigo-300">
                    <FaBookOpen aria-hidden="true" />
                  </div>
                )}
                <div className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                    {course.category || "Course"}
                  </p>
                  <h3 className="mt-2 line-clamp-2 min-h-12 font-semibold text-slate-900 dark:text-white">
                    {course.title}
                  </h3>
                  <p className="mt-2 line-clamp-2 min-h-10 text-sm text-slate-600 dark:text-slate-400">
                    {course.short_description || course.reason}
                  </p>
                  <p className="mt-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                    {course.reason}
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
                    <span>{course.level || "All levels"}</span>
                    <span>
                      {course.price == null
                        ? "Price unavailable"
                        : Number(course.price) === 0
                          ? "Free"
                          : `₹${course.price}`}
                    </span>
                  </div>
                  <Link
                    to={`/courses/${course.id}`}
                    className="mt-4 flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                  >
                    View course
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

export default LearningEngagementSection;
