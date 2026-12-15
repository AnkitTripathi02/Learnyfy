import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getWishlist, removeFromWishlist } from "../api/phaseOneApi";

const Wishlist = () => {
  const navigate = useNavigate();
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getWishlist().then(setCourses).finally(() => setLoading(false));
  }, []);

  const removeCourse = async (courseId: string) => {
    await removeFromWishlist(courseId);
    setCourses((previous) => previous.filter((course) => course.id !== courseId));
  };

  if (loading) return <main className="flex min-h-[830px] items-center justify-center text-white">Loading wishlist...</main>;

  return (
    <main className="min-h-[830px] p-8 text-white">
      <h1 className="text-3xl font-bold">My Wishlist</h1>
      {courses.length === 0 ? (
        <p className="mt-6 text-slate-400">No saved courses yet.</p>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((course) => (
            <article key={course.id} className="overflow-hidden rounded-2xl border border-[#2c2545] bg-[#161122]">
              <img src={course.thumbnail || "https://placehold.co/600x400"} alt={course.title} className="h-40 w-full object-cover" />
              <div className="p-5">
                <h2 className="text-xl font-semibold">{course.title}</h2>
                <p className="mt-2 line-clamp-2 text-sm text-slate-400">{course.short_description}</p>
                <div className="mt-5 flex gap-3">
                  <button onClick={() => navigate(`/courses/${course.id}`)} className="flex-1 rounded-xl bg-purple-600 px-4 py-2.5 font-semibold">View course</button>
                  <button onClick={() => removeCourse(course.id)} className="rounded-xl border border-red-400/30 px-4 py-2.5 text-red-300">Remove</button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </main>
  );
};

export default Wishlist;
