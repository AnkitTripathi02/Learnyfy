import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Swal from "sweetalert2";
import { getQuiz, submitQuiz } from "../api/phaseOneApi";

const Quiz = () => {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const [quiz, setQuiz] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!quizId) return;
    getQuiz(Number(quizId)).then(setQuiz).catch(async () => {
      await Swal.fire({ icon: "error", title: "Quiz unavailable", background: "#161122", color: "#fff" });
      navigate(-1);
    });
  }, [quizId, navigate]);

  const handleSubmit = async () => {
    if (!quiz || quiz.questions.some((question: any) => !answers[String(question.id)])) {
      await Swal.fire({ icon: "warning", title: "Answer every question", background: "#161122", color: "#fff" });
      return;
    }
    try {
      setSubmitting(true);
      const result = await submitQuiz(Number(quizId), answers);
      await Swal.fire({
        icon: result.is_passed ? "success" : "info",
        title: result.is_passed ? "Quiz passed!" : "Quiz not passed",
        text: `You scored ${result.score}%. Required: ${result.passing_score}%`,
        background: "#161122",
        color: "#fff",
        confirmButtonColor: "#8b5cf6",
      });
      if (result.is_passed) navigate(-1);
    } catch (error: any) {
      await Swal.fire({ icon: "error", title: "Unable to submit quiz", text: error?.response?.data?.detail || "Please try again.", background: "#161122", color: "#fff" });
    } finally {
      setSubmitting(false);
    }
  };

  if (!quiz) return <main className="flex min-h-screen items-center justify-center bg-[#0f0b1f] text-white">Loading quiz...</main>;

  return (
    <main className="min-h-screen bg-[#0f0b1f] px-4 py-10 text-white">
      <div className="mx-auto max-w-3xl">
        <button onClick={() => navigate(-1)} className="mb-6 text-sm text-purple-300">← Back</button>
        <h1 className="text-3xl font-bold">{quiz.title}</h1>
        {quiz.description && <p className="mt-2 text-slate-400">{quiz.description}</p>}
        <div className="mt-8 space-y-6">
          {quiz.questions.map((question: any, index: number) => (
            <section key={question.id} className="rounded-2xl border border-white/10 bg-[#161122] p-6">
              <h2 className="font-semibold">{index + 1}. {question.question}</h2>
              <div className="mt-4 grid gap-3">
                {(["A", "B", "C", "D"] as const).map((option) => (
                  <label key={option} className={`cursor-pointer rounded-xl border px-4 py-3 ${answers[String(question.id)] === option ? "border-purple-500 bg-purple-500/10" : "border-white/10 bg-white/[0.03]"}`}>
                    <input type="radio" name={`question-${question.id}`} value={option} checked={answers[String(question.id)] === option} onChange={() => setAnswers((previous) => ({ ...previous, [String(question.id)]: option }))} className="mr-3 accent-purple-500" />
                    {question[`option_${option.toLowerCase()}`]}
                  </label>
                ))}
              </div>
            </section>
          ))}
        </div>
        <button onClick={handleSubmit} disabled={submitting} className="mt-8 w-full rounded-xl bg-purple-600 px-5 py-3 font-semibold disabled:opacity-60">{submitting ? "Submitting..." : "Submit quiz"}</button>
      </div>
    </main>
  );
};

export default Quiz;
