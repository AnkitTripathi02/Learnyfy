import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronDown, ChevronUp } from "lucide-react";
import { getCourseById } from "../api/courseApi";
import ModuleModal from "../components/course/ModuleModal";
import ModuleForm from "../components/course/ModuleForm";
import LessonForm from "../components/lesson/LessonForm";
import { enrollCourse } from "../api/enrollmentApi";
import Navbar from "../components/home/Navbar";
import Footer from "../components/home/Footer";
import Swal from "sweetalert2";
import axios from "axios";
import {
    createPaymentOrder,
    reportPaymentStatus,
    verifyPayment,
} from "../api/paymentApi";
import { CouponQuote, validateCoupon } from "../api/couponApi";
import {
    addToWishlist,
    getCourseQuizzes,
    getCourseReviews,
    removeFromWishlist,
    saveCourseReview,
    createQuiz,
    createQuizQuestion,
} from "../api/phaseOneApi";

import {
    getModules,
    createModule,
    updateModule,
    deleteModule,
} from "../api/moduleApi";

import {
    getLessons,
    createLesson,
    updateLesson,
    deleteLesson,
} from "../api/lessonApi";
import { getAccessToken } from "../utils/authStorage";

const CourseDetails = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const user = JSON.parse(localStorage.getItem("user") || "{}");
    const isAdmin = user.role === "admin";
    const isAuthenticated = Boolean(getAccessToken());

    const [course, setCourse] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    const [modules, setModules] = useState<any[]>([]);

    const [showModuleModal, setShowModuleModal] = useState(false);
    const [selectedModule, setSelectedModule] = useState<any>(null);

    const [showLessonModal, setShowLessonModal] = useState(false);
    const [selectedLesson, setSelectedLesson] = useState<any>(null);

    const [selectedModuleId, setSelectedModuleId] =
        useState<string>("");

    const [lessons, setLessons] = useState<Record<string, any[]>>({});
    const [reviews, setReviews] = useState<any>({ average_rating: 0, count: 0, reviews: [] });
    const [quizzes, setQuizzes] = useState<any[]>([]);
    const [wishlisted, setWishlisted] = useState(false);
    const [couponCode, setCouponCode] = useState("");
    const [appliedCoupon, setAppliedCoupon] = useState<CouponQuote | null>(null);
    const [couponError, setCouponError] = useState("");
    const [couponLoading, setCouponLoading] = useState(false);

    const handleApplyCoupon = async () => {
        const userData = localStorage.getItem("user");
        const currentUser = userData ? JSON.parse(userData) : null;
        if (!currentUser?.id) {
            navigate("/login");
            return;
        }
        const codes = couponCode
            .split(",")
            .map((code) => code.trim().toUpperCase())
            .filter(Boolean);
        if (!id || codes.length === 0) {
            setCouponError("Enter a coupon code first.");
            return;
        }

        setCouponLoading(true);
        setCouponError("");
        try {
            const quote = await validateCoupon(id, codes);
            setAppliedCoupon(quote);
            setCouponCode(quote.code);
        } catch (error: unknown) {
            const message = axios.isAxiosError<{ detail?: string; message?: string }>(error)
                ? error.response?.data?.detail ||
                  error.response?.data?.message ||
                  "Unable to validate this coupon."
                : "Unable to validate this coupon.";
            setAppliedCoupon(null);
            setCouponError(message);
        } finally {
            setCouponLoading(false);
        }
    };

    // =========================================================
    // ACCORDION STATE
    // =========================================================
    const [expandedModuleId, setExpandedModuleId] =
        useState<string | null>(null);

    // =========================================================
    // TOGGLE MODULE
    // =========================================================
    const toggleModule = (moduleId: string) => {
        setExpandedModuleId((prev) =>
            prev === moduleId ? null : moduleId
        );
    };

    // =========================================================
    // LOAD COURSE
    // =========================================================
    const loadCourse = async () => {
        try {
            if (!id) return;

            const response = await getCourseById(id);

            setCourse(response);
            const [reviewData, quizData] = await Promise.all([
                getCourseReviews(id).catch(() => ({ average_rating: 0, count: 0, reviews: [] })),
                getCourseQuizzes(id).catch(() => []),
            ]);
            setReviews(reviewData);
            setQuizzes(quizData);
        } catch (error) {
            console.error("Course fetch error:", error);
        } finally {
            setLoading(false);
        }
    };

    // =========================================================
    // LOAD LESSONS
    // =========================================================
    const loadLessons = async (moduleId: string) => {
        try {
            const data = await getLessons(moduleId);

            console.log("Lessons:", data);

            setLessons((prev) => ({
                ...prev,
                [moduleId]: data,
            }));
        } catch (error) {
            console.error("Lesson fetch error:", error);
        }
    };

    // =========================================================
    // LOAD MODULES
    // =========================================================
    const loadModules = async () => {
        try {
            if (!id) return;

            const response = await getModules(id);

            setModules(response);

            response.forEach((module: any) => {
                loadLessons(module.id);
            });
        } catch (error) {
            console.error("Module fetch error:", error);
        }
    };

    // =========================================================
    // LOAD RAZORPAY
    // =========================================================
    const loadRazorpay = () => {
        return new Promise<boolean>((resolve) => {
            if ((window as any).Razorpay) {
                resolve(true);
                return;
            }

            const script = document.createElement("script");

            script.src =
                "https://checkout.razorpay.com/v1/checkout.js";

            script.onload = () => resolve(true);

            script.onerror = () => resolve(false);

            document.body.appendChild(script);
        });
    };

    // =========================================================
    // DELETE MODULE
    // =========================================================
    const handleDeleteModule = async (moduleId: string) => {
        const result = await Swal.fire({
            icon: "warning",
            title: "Delete Module?",
            text: "Are you sure you want to delete this module?",
            background: "#161122",
            color: "#ffffff",
            showCancelButton: true,
            confirmButtonText: "Yes, Delete",
            cancelButtonText: "Cancel",
            confirmButtonColor: "#dc2626",
            cancelButtonColor: "#374151",
            reverseButtons: true,
        });

        if (!result.isConfirmed) {
            return;
        }

        try {
            await deleteModule(moduleId);

            if (expandedModuleId === moduleId) {
                setExpandedModuleId(null);
            }

            await loadModules();

            await Swal.fire({
                icon: "success",
                title: "Module Deleted!",
                text: "The module has been deleted successfully.",
                background: "#161122",
                color: "#ffffff",
                confirmButtonColor: "#6366f1",
                timer: 1800,
                showConfirmButton: false,
            });

        } catch (error: any) {
            console.error("Delete module error:", error);

            Swal.fire({
                icon: "error",
                title: "Delete Failed",
                text:
                    error?.response?.data?.detail ||
                    "Unable to delete the module.",
                background: "#161122",
                color: "#ffffff",
                confirmButtonColor: "#6366f1",
            });
        }
    };

    const handleAddReview = async () => {
        if (!id) return;
        if (!getAccessToken()) {
            navigate("/login");
            return;
        }
        const result = await Swal.fire({
            title: "Write a course review",
            html: `
                <select id="review-rating" class="swal2-input" style="height:44px">
                    <option value="5">5 - Excellent</option>
                    <option value="4">4 - Very good</option>
                    <option value="3">3 - Good</option>
                    <option value="2">2 - Fair</option>
                    <option value="1">1 - Poor</option>
                </select>
                <textarea id="review-comment" class="swal2-textarea" placeholder="Share your experience"></textarea>
            `,
            showCancelButton: true,
            confirmButtonText: "Submit review",
            confirmButtonColor: "#8b5cf6",
            background: "#161122",
            color: "#ffffff",
            preConfirm: () => ({
                rating: Number((document.getElementById("review-rating") as HTMLSelectElement).value),
                comment: (document.getElementById("review-comment") as HTMLTextAreaElement).value,
            }),
        });
        if (!result.isConfirmed) return;
        try {
            await saveCourseReview(id, result.value);
            const updated = await getCourseReviews(id);
            setReviews(updated);
            Swal.fire({ icon: "success", title: "Review submitted", background: "#161122", color: "#fff" });
        } catch (error: any) {
            Swal.fire({ icon: "error", title: "Unable to save review", text: error?.response?.data?.detail || "Please try again.", background: "#161122", color: "#fff" });
        }
    };

    const handleCreateQuiz = async () => {
        if (!id) return;
        const titleResult = await Swal.fire({
            title: "Create course quiz",
            input: "text",
            inputLabel: "Quiz title",
            inputPlaceholder: "Final assessment",
            inputValue: "Final Assessment",
            showCancelButton: true,
            confirmButtonText: "Create",
            confirmButtonColor: "#8b5cf6",
            background: "#161122",
            color: "#ffffff",
        });
        if (!titleResult.isConfirmed || !titleResult.value) return;
        try {
            const quiz = await createQuiz(id, {
                title: titleResult.value,
                description: "Complete this assessment to earn your certificate.",
                passing_score: 70,
            });
            const questionResult = await Swal.fire({
                title: "Add first question",
                html: `
                    <input id="q-text" class="swal2-input" placeholder="Question">
                    <input id="q-a" class="swal2-input" placeholder="Option A">
                    <input id="q-b" class="swal2-input" placeholder="Option B">
                    <input id="q-c" class="swal2-input" placeholder="Option C">
                    <input id="q-d" class="swal2-input" placeholder="Option D">
                    <select id="q-correct" class="swal2-input" style="height:44px">
                        <option value="A">Correct: A</option><option value="B">Correct: B</option>
                        <option value="C">Correct: C</option><option value="D">Correct: D</option>
                    </select>
                `,
                showCancelButton: false,
                confirmButtonText: "Add question",
                confirmButtonColor: "#8b5cf6",
                background: "#161122",
                color: "#ffffff",
                preConfirm: () => ({
                    question: (document.getElementById("q-text") as HTMLInputElement).value,
                    option_a: (document.getElementById("q-a") as HTMLInputElement).value,
                    option_b: (document.getElementById("q-b") as HTMLInputElement).value,
                    option_c: (document.getElementById("q-c") as HTMLInputElement).value,
                    option_d: (document.getElementById("q-d") as HTMLInputElement).value,
                    correct_option: (document.getElementById("q-correct") as HTMLSelectElement).value,
                }),
            });
            if (questionResult.isConfirmed) {
                await createQuizQuestion(quiz.id, questionResult.value);
            }
            setQuizzes(await getCourseQuizzes(id));
            Swal.fire({ icon: "success", title: "Quiz created", background: "#161122", color: "#fff" });
        } catch (error: any) {
            Swal.fire({ icon: "error", title: "Unable to create quiz", text: error?.response?.data?.detail || "Please try again.", background: "#161122", color: "#fff" });
        }
    };

    const toggleWishlist = async () => {
        if (!id) return;
        if (!getAccessToken()) {
            navigate("/login");
            return;
        }
        try {
            if (wishlisted) {
                await removeFromWishlist(id);
                setWishlisted(false);
            } else {
                await addToWishlist(id);
                setWishlisted(true);
            }
        } catch (error: any) {
            Swal.fire({
                icon: "error",
                title: "Unable to update wishlist",
                text: error?.response?.data?.detail || "Please try again.",
                background: "#161122",
                color: "#ffffff",
            });
        }
    };

    // =========================================================
    // INITIAL LOAD
    // =========================================================
    useEffect(() => {
        loadCourse();
        loadModules();
    }, [id]);

    // =========================================================
    // LOADING
    // =========================================================
    if (loading) {
        return (
            <div className="flex h-screen items-center justify-center text-white">
                Loading course...
            </div>
        );
    }

    // =========================================================
    // COURSE NOT FOUND
    // =========================================================
    if (!course) {
        return (
            <div className="flex h-screen items-center justify-center text-gray-400">
                Course not found
            </div>
        );
    }

    // =========================================================
    // UI
    // =========================================================
    return (
        <>
            <Navbar />

            <div className="min-h-screen bg-[#0b0914] pt-24 p-8 text-white">

                {/* =====================================================
                    BACK BUTTON
                ====================================================== */}
                <button
                    onClick={() => navigate("/courses")}
                    className="
                        mb-6
                        flex
                        items-center
                        gap-2
                        rounded-xl
                        border
                        border-[#2c2545]
                        bg-[#161122]
                        px-5
                        py-3
                        text-gray-300
                        transition
                        hover:bg-[#241d35]
                        hover:text-white
                    "
                >
                    ← Back to Courses
                </button>

                {/* =====================================================
                    COURSE HEADER
                ====================================================== */}
                <div
                    className="
                        overflow-hidden
                        rounded-3xl
                        border
                        border-[#2c2545]
                        bg-gradient-to-br
                        from-[#161122]
                        to-[#0f0b1d]
                        shadow-2xl
                    "
                >
                    <div className="grid gap-8 p-8 lg:grid-cols-2">

                        {/* =================================================
                            COURSE IMAGE
                        ================================================== */}
                        <div className="group relative overflow-hidden rounded-2xl">

                            <img
                                src={
                                    course.thumbnail &&
                                        course.thumbnail !== ""
                                        ? course.thumbnail
                                        : "https://placehold.co/600x400?text=LearnyFy"
                                }
                                alt={course.title}
                                className="
                                    h-[350px]
                                    w-full
                                    rounded-2xl
                                    object-cover
                                    shadow-xl
                                    transition
                                    duration-500
                                    hover:scale-105
                                "
                            />

                            {/* Category */}
                            <span
                                className="
                                    absolute
                                    left-5
                                    top-5
                                    rounded-full
                                    bg-indigo-600
                                    px-4
                                    py-2
                                    text-sm
                                    font-semibold
                                    text-white
                                "
                            >
                                {course.category}
                            </span>

                            {/* Price */}
                            <span
                                className="
                                    absolute
                                    right-5
                                    top-5
                                    rounded-full
                                    bg-green-500
                                    px-4
                                    py-2
                                    text-sm
                                    font-semibold
                                    text-white
                                "
                            >
                                {Number(course.price) === 0
                                    ? "FREE"
                                    : `₹${course.price}`}
                            </span>
                        </div>

                        {/* =================================================
                            COURSE INFO
                        ================================================== */}
                        <div className="flex flex-col justify-center">

                            <h1
                                className="
                                    text-4xl
                                    font-extrabold
                                    leading-tight
                                "
                            >
                                {course.title}
                            </h1>

                            {/* Rating */}
                            <div className="mt-4 flex items-center gap-2 text-yellow-400">
                                {"★".repeat(Math.round(reviews.average_rating))}
                                <span className="text-gray-500">{"☆".repeat(5 - Math.round(reviews.average_rating))}</span>
                                <span className="text-gray-300">
                                    {reviews.average_rating || "New"} ({reviews.count} Reviews)
                                </span>
                            </div>
                            <button
                                type="button"
                                onClick={toggleWishlist}
                                className={`mt-4 w-fit rounded-xl border px-4 py-2 text-sm font-semibold transition ${wishlisted ? "border-pink-400 bg-pink-500/15 text-pink-300" : "border-white/10 bg-white/5 text-gray-300 hover:border-pink-400"}`}
                            >
                                {wishlisted ? "♥ Saved to wishlist" : "♡ Add to wishlist"}
                            </button>

                            {/* Description */}
                            <p
                                className="
                                    mt-5
                                    leading-relaxed
                                    text-gray-400
                                "
                            >
                                {course.description}
                            </p>

                            {/* Course Meta */}
                            <div
                                className="
                                    mt-6
                                    grid
                                    grid-cols-2
                                    gap-4
                                "
                            >
                                {/* Instructor */}
                                <div className="rounded-xl bg-[#241d35] p-4">
                                    <p className="text-sm text-gray-400">
                                        Instructor
                                    </p>

                                    <p className="font-semibold">
                                        {course.instructor}
                                    </p>
                                </div>

                                {/* Duration */}
                                <div className="rounded-xl bg-[#241d35] p-4">
                                    <p className="text-sm text-gray-400">
                                        Duration
                                    </p>

                                    <p className="font-semibold">
                                        {course.duration}
                                    </p>
                                </div>
                            </div>

                            {!isAdmin && Number(course.price) > 0 && (
                                <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                                    <label
                                        htmlFor="course-coupon"
                                        className="block text-sm font-semibold text-white"
                                    >
                                        Have a coupon?
                                    </label>
                                    <div className="mt-3 flex gap-2">
                                        <input
                                            id="course-coupon"
                                            value={couponCode}
                                            onChange={(event) => {
                                                setCouponCode(event.target.value.toUpperCase());
                                                setAppliedCoupon(null);
                                                setCouponError("");
                                            }}
                                            maxLength={110}
                                            placeholder="Code or codes separated by commas"
                                            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0f0b1d] px-4 py-3 text-sm uppercase text-white outline-none placeholder:normal-case placeholder:text-slate-500 focus:border-indigo-400"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => void handleApplyCoupon()}
                                            disabled={couponLoading || !couponCode.trim()}
                                            className="rounded-xl border border-indigo-400/40 px-4 py-3 text-sm font-semibold text-indigo-200 transition hover:bg-indigo-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {couponLoading ? "Checking..." : "Apply"}
                                        </button>
                                    </div>
                                    {couponError && (
                                        <p role="alert" className="mt-2 text-sm text-rose-300">
                                            {couponError}
                                        </p>
                                    )}
                                    {appliedCoupon && (
                                        <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/10 pt-4 text-sm">
                                            <span className="text-emerald-300">
                                                {appliedCoupon.code} applied · {appliedCoupon.discount_percent}% off
                                            </span>
                                            <span className="text-right">
                                                <span className="mr-2 text-slate-500 line-through">
                                                    ₹{appliedCoupon.base_amount.toFixed(2)}
                                                </span>
                                                <strong className="text-white">
                                                    {appliedCoupon.final_amount === 0
                                                        ? "FREE"
                                                        : `₹${appliedCoupon.final_amount.toFixed(2)}`}
                                                </strong>
                                            </span>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* =================================================
                                ENROLL BUTTON
                            ================================================== */}
                            {!isAdmin && (
                                <>
                                <button
                                    type="button"
                                    onClick={() =>
                                        navigate(`/courses/${course.id}/preview`)
                                    }
                                    className="
                                        mt-8
                                        w-full
                                        rounded-xl
                                        border border-indigo-400/40
                                        bg-indigo-500/10
                                        py-3
                                        text-base
                                        font-bold
                                        text-indigo-300
                                        transition
                                        hover:bg-indigo-500/20
                                    "
                                >
                                    Watch 10-Min Preview
                                </button>
                                <button
                                    onClick={async () => {
                                        try {
                                            const userData =
                                                localStorage.getItem("user");

                                            if (!userData) {
                                                const result =
                                                    await Swal.fire({
                                                        icon: "info",
                                                        title: "Login Required",
                                                        text: "Please login first to enroll in this course.",
                                                        background:
                                                            "#161122",
                                                        color: "#ffffff",
                                                        confirmButtonText:
                                                            "Login Now",
                                                        cancelButtonText:
                                                            "Maybe Later",
                                                        showCancelButton:
                                                            true,
                                                        confirmButtonColor:
                                                            "#6366f1",
                                                        cancelButtonColor:
                                                            "#374151",
                                                    });

                                                if (result.isConfirmed) {
                                                    navigate("/login");
                                                }

                                                return;
                                            }

                                            const loggedInUser =
                                                JSON.parse(userData);

                                            if (!loggedInUser?.id) {
                                                navigate("/login");
                                                return;
                                            }

                                            // =====================================
                                            // FREE COURSE
                                            // =====================================
                                            if (Number(course.price) === 0) {

                                                try {
                                                    Swal.fire({
                                                        title: "Enrolling...",
                                                        text: "Please wait...",
                                                        background: "#161122",
                                                        color: "#ffffff",
                                                        allowOutsideClick: false,
                                                        showConfirmButton: false,
                                                        didOpen: () => {
                                                            Swal.showLoading();
                                                        },
                                                    });

                                                    // =====================================================
                                                    // ENROLL USER
                                                    // If already enrolled, backend returns existing enrollment
                                                    // instead of throwing 400
                                                    // =====================================================
                                                    await enrollCourse(
                                                        course.id,
                                                        loggedInUser.id
                                                    );

                                                    // =====================================================
                                                    // SUCCESS
                                                    // =====================================================
                                                    await Swal.fire({
                                                        icon: "success",
                                                        title: "You're Enrolled! 🎉",
                                                        text: `You have successfully enrolled in ${course.title}.`,
                                                        background: "#161122",
                                                        color: "#ffffff",
                                                        confirmButtonText: "Start Learning",
                                                        confirmButtonColor: "#6366f1",
                                                    });

                                                    // =====================================================
                                                    // GO TO LEARNING PAGE
                                                    // =====================================================
                                                    navigate(`/dashboard/learn/${course.id}`);

                                                } catch (error: any) {

                                                    console.error(
                                                        "Free course enrollment error:",
                                                        error
                                                    );

                                                    Swal.fire({
                                                        icon: "warning",
                                                        title: "Enrollment Failed",
                                                        text:
                                                            error?.response?.data?.detail ||
                                                            "Unable to enroll in this course.",
                                                        background: "#161122",
                                                        color: "#ffffff",
                                                        confirmButtonColor: "#6366f1",
                                                    });
                                                }

                                                return;
                                            }

                                            // =====================================
                                            // PAID COURSE
                                            // =====================================
                                            Swal.fire({
                                                title: "Preparing Payment...",
                                                text: "Please wait...",
                                                background:
                                                    "#161122",
                                                color: "#ffffff",
                                                allowOutsideClick:
                                                    false,
                                                showConfirmButton:
                                                    false,
                                                didOpen: () => {
                                                    Swal.showLoading();
                                                },
                                            });

                                            // Create Razorpay order
                                            const order =
                                                await createPaymentOrder(
                                                    course.id,
                                                    loggedInUser.id,
                                                    appliedCoupon?.codes
                                                );

                                            Swal.close();

                                            if (order.free_enrollment) {
                                                await Swal.fire({
                                                    icon: "success",
                                                    title: "You're Enrolled! 🎉",
                                                    text: `Your ${appliedCoupon?.discount_percent ?? order.discount_percent}% coupon covered the full price of ${course.title}.`,
                                                    background: "#161122",
                                                    color: "#ffffff",
                                                    confirmButtonText: "Start Learning",
                                                    confirmButtonColor: "#6366f1",
                                                });
                                                navigate(`/dashboard/learn/${course.id}`);
                                                return;
                                            }

                                            const razorpayLoaded = await loadRazorpay();
                                            if (!razorpayLoaded) {
                                                await reportPaymentStatus(
                                                    order.order_id,
                                                    "failed"
                                                ).catch((statusError: unknown) => {
                                                    console.error(
                                                        "Failed to report payment gateway load failure:",
                                                        statusError
                                                    );
                                                });
                                                Swal.fire({
                                                    icon: "error",
                                                    title: "Payment Error",
                                                    text: "Unable to load payment gateway.",
                                                    background: "#161122",
                                                    color: "#ffffff",
                                                });
                                                return;
                                            }

                                            let paymentCompleted = false;
                                            const options = {
                                                key: order.key_id,

                                                amount: order.amount,

                                                currency:
                                                    order.currency ||
                                                    "INR",

                                                name: "LearnyFy",

                                                description:
                                                    course.title,

                                                order_id:
                                                    order.order_id,

                                                handler:
                                                    async function (
                                                        response: any
                                                    ) {
                                                        paymentCompleted = true;
                                                        try {
                                                            Swal.fire({
                                                                title: "Verifying Payment...",
                                                                text: "Please wait...",
                                                                background:
                                                                    "#161122",
                                                                color: "#ffffff",
                                                                allowOutsideClick:
                                                                    false,
                                                                showConfirmButton:
                                                                    false,
                                                                didOpen: () => {
                                                                    Swal.showLoading();
                                                                },
                                                            });

                                                            await verifyPayment(
                                                                {
                                                                    razorpay_order_id:
                                                                        response.razorpay_order_id,

                                                                    razorpay_payment_id:
                                                                        response.razorpay_payment_id,

                                                                    razorpay_signature:
                                                                        response.razorpay_signature,

                                                                    course_id:
                                                                        course.id,

                                                                    user_id:
                                                                        loggedInUser.id,
                                                                }
                                                            );

                                                            await Swal.fire({
                                                                icon: "success",
                                                                title: "Payment Successful! 🎉",
                                                                text: `You are now enrolled in ${course.title}.`,
                                                                background:
                                                                    "#161122",
                                                                color: "#ffffff",
                                                                confirmButtonText:
                                                                    "Start Learning",
                                                                confirmButtonColor:
                                                                    "#6366f1",
                                                            });

                                                            navigate(`/dashboard/learn/${course.id}`);
                                                        } catch (
                                                        error: any
                                                        ) {
                                                            console.error(
                                                                "Payment verification error:",
                                                                error
                                                            );

                                                            Swal.fire({
                                                                icon: "error",
                                                                title: "Payment Verification Failed",
                                                                text:
                                                                    error
                                                                        ?.response
                                                                        ?.data
                                                                        ?.detail ||
                                                                    "Payment could not be verified.",
                                                                background:
                                                                    "#161122",
                                                                color: "#ffffff",
                                                                confirmButtonColor:
                                                                    "#6366f1",
                                                            });
                                                        }
                                                    },

                                                prefill: {
                                                    name:
                                                        loggedInUser.name ||
                                                        loggedInUser.username ||
                                                        "",

                                                    email:
                                                        loggedInUser.email ||
                                                        "",
                                                },

                                                theme: {
                                                    color: "#6366f1",
                                                },

                                                modal: {
                                                    ondismiss:
                                                        function () {
                                                            if (!paymentCompleted) {
                                                                void reportPaymentStatus(
                                                                    order.order_id,
                                                                    "cancelled"
                                                                ).catch((statusError: unknown) => {
                                                                    console.error(
                                                                        "Failed to report cancelled payment:",
                                                                        statusError
                                                                    );
                                                                });
                                                            }
                                                        },
                                                },
                                            };

                                            const razorpay =
                                                new (window as any).Razorpay(
                                                    options
                                                );

                                            razorpay.on(
                                                "payment.failed",
                                                (failure: any) => {
                                                    void reportPaymentStatus(
                                                        failure?.error?.metadata?.order_id ||
                                                            order.order_id,
                                                        "failed"
                                                    ).catch((statusError: unknown) => {
                                                        console.error(
                                                            "Failed to report failed payment:",
                                                            statusError
                                                        );
                                                    });
                                                }
                                            );
                                            razorpay.open();
                                        } catch (error: any) {
                                            console.error(
                                                "Enrollment/Payment Error:",
                                                error
                                            );

                                            Swal.fire({
                                                icon: "error",
                                                title: "Something went wrong",
                                                text:
                                                    error?.response
                                                        ?.data?.detail ||
                                                    "Unable to process your request.",
                                                background:
                                                    "#161122",
                                                color: "#ffffff",
                                                confirmButtonColor:
                                                    "#6366f1",
                                            });
                                        }
                                    }}
                                    className="
                                        mt-8
                                        rounded-xl
                                        bg-gradient-to-r
                                        from-indigo-600
                                        to-purple-600
                                        py-4
                                        text-lg
                                        font-bold
                                        text-white
                                        shadow-lg
                                        transition
                                        hover:scale-105
                                    "
                                >
                                    Enroll Now 🚀
                                </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {(quizzes.length > 0 || isAdmin) && (
                    <div className="mt-8 rounded-2xl border border-purple-500/20 bg-[#161122] p-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-2xl font-bold">Course assessment</h2>
                            {isAdmin && <button onClick={handleCreateQuiz} className="rounded-lg bg-purple-600 px-4 py-2 font-semibold">+ Create quiz</button>}
                        </div>
                        <p className="mt-2 text-sm text-gray-400">Pass the quiz to unlock your course certificate.</p>
                        <div className="mt-5 space-y-3">
                            {quizzes.map((quiz) => (
                                <button
                                    key={quiz.id}
                                    onClick={() => navigate(`/quiz/${quiz.id}`)}
                                    className="flex w-full items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-5 py-4 text-left transition hover:border-purple-500"
                                >
                                    <span>
                                        <span className="block font-semibold">{quiz.title}</span>
                                        <span className="mt-1 block text-sm text-gray-400">Passing score: {quiz.passing_score}%</span>
                                    </span>
                                    <span className="rounded-lg bg-purple-600 px-3 py-2 text-sm font-semibold">Start quiz</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                <div className="mt-8 rounded-2xl border border-[#2c2545] bg-[#161122] p-8">
                    <div className="flex items-center justify-between">
                        <h2 className="text-2xl font-bold">Reviews</h2>
                        {isAuthenticated ? (
                            <button onClick={handleAddReview} className="rounded-lg bg-yellow-500 px-4 py-2 font-semibold text-black">Write review</button>
                        ) : (
                            <button
                                type="button"
                                onClick={() => navigate("/login")}
                                className="rounded-lg bg-yellow-500 px-4 py-2 font-semibold text-black"
                            >
                                Log in to review
                            </button>
                        )}
                    </div>
                    {reviews.reviews.length === 0 ? (
                        <p className="mt-5 text-gray-400">
                            {isAuthenticated
                                ? "No reviews yet. Be the first to review this course."
                                : "No reviews yet. Log in to leave a review."}
                        </p>
                    ) : (
                        <div className="mt-5 grid gap-4 md:grid-cols-2">
                            {reviews.reviews.slice(0, 4).map((review: any) => (
                                <article key={review.id} className="rounded-xl border border-white/10 p-4">
                                    <div className="flex justify-between">
                                        <strong>{review.student_name}</strong>
                                        <span className="text-yellow-400">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
                                    </div>
                                    {review.comment && <p className="mt-3 text-sm text-gray-400">{review.comment}</p>}
                                </article>
                            ))}
                        </div>
                    )}
                </div>

                {/* =========================================================
                    MODULES SECTION
                ========================================================== */}
                <div
                    className="
                        mt-8
                        rounded-2xl
                        border
                        border-[#2c2545]
                        bg-[#161122]
                        p-8
                    "
                >

                    {/* =====================================================
                        MODULE HEADER
                    ====================================================== */}
                    <div className="flex items-center justify-between">

                        <h2 className="text-2xl font-bold">
                            Modules
                        </h2>

                        {isAdmin && (
                            <button
                                onClick={() => {
                                    setSelectedModule(null);
                                    setShowModuleModal(true);
                                }}
                                className="
                                    rounded-lg
                                    bg-purple-600
                                    px-4
                                    py-2
                                    transition
                                    hover:bg-purple-700
                                "
                            >
                                + Add Module
                            </button>
                        )}
                    </div>

                    {/* =====================================================
                        MODULE LIST
                    ====================================================== */}
                    <div className="mt-6 space-y-4">

                        {modules.length === 0 ? (
                            <div className="text-gray-400">
                                No modules available.
                            </div>
                        ) : (
                            modules.map((module, index) => {

                                const isExpanded =
                                    expandedModuleId === module.id;

                                return (
                                    <div
                                        key={module.id}
                                        className="
                                            overflow-hidden
                                            rounded-xl
                                            border
                                            border-[#2c2545]
                                            bg-[#1b1528]
                                        "
                                    >

                                        {/* =====================================
                                            MODULE HEADER
                                        ====================================== */}
                                        <div
                                            className={`
                                                flex
                                                items-center
                                                justify-between
                                                gap-4
                                                p-5
                                                transition
                                                ${isExpanded
                                                    ? "bg-[#211a31]"
                                                    : "hover:bg-[#211a31]"
                                                }
                                            `}
                                        >

                                            {/* LEFT SIDE */}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    toggleModule(
                                                        module.id
                                                    )
                                                }
                                                className="
                                                    flex
                                                    min-w-0
                                                    flex-1
                                                    items-center
                                                    gap-4
                                                    text-left
                                                "
                                            >

                                                {/* MODULE NUMBER */}
                                                <div
                                                    className="
                                                        flex
                                                        h-10
                                                        w-10
                                                        shrink-0
                                                        items-center
                                                        justify-center
                                                        rounded-full
                                                        bg-purple-600
                                                        font-bold
                                                    "
                                                >
                                                    {index + 1}
                                                </div>

                                                {/* MODULE INFO */}
                                                <div className="min-w-0">

                                                    <h3
                                                        className="
                                                            text-lg
                                                            font-semibold
                                                            text-white
                                                        "
                                                    >
                                                        {module.title}
                                                    </h3>

                                                    <p
                                                        className="
                                                            mt-1
                                                            text-sm
                                                            text-gray-400
                                                        "
                                                    >
                                                        {module.description}
                                                    </p>

                                                </div>
                                            </button>

                                            {/* =================================
                                                RIGHT ACTIONS
                                            ================================== */}
                                            <div
                                                className="
                                                    flex
                                                    shrink-0
                                                    items-center
                                                    gap-2
                                                "
                                            >

                                                {isAdmin && (
                                                    <>
                                                        {/* ADD LESSON */}
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedModuleId(
                                                                    module.id
                                                                );

                                                                setSelectedLesson(
                                                                    null
                                                                );

                                                                setShowLessonModal(
                                                                    true
                                                                );
                                                            }}
                                                            className="
                                                                rounded-lg
                                                                bg-green-600
                                                                px-3
                                                                py-2
                                                                text-sm
                                                                font-medium
                                                                transition
                                                                hover:bg-green-700
                                                            "
                                                        >
                                                            + Add Lesson
                                                        </button>

                                                        {/* EDIT MODULE */}
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setSelectedModule(
                                                                    module
                                                                );

                                                                setShowModuleModal(
                                                                    true
                                                                );
                                                            }}
                                                            className="
                                                                rounded-lg
                                                                bg-blue-600
                                                                px-3
                                                                py-2
                                                                text-sm
                                                                transition
                                                                hover:bg-blue-700
                                                            "
                                                        >
                                                            Edit
                                                        </button>

                                                        {/* DELETE MODULE */}
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleDeleteModule(
                                                                    module.id
                                                                )
                                                            }
                                                            className="
                                                                rounded-lg
                                                                bg-red-600
                                                                px-3
                                                                py-2
                                                                text-sm
                                                                transition
                                                                hover:bg-red-700
                                                            "
                                                        >
                                                            Delete
                                                        </button>
                                                    </>
                                                )}

                                                {/* =================================
                                                    EXPAND / COLLAPSE
                                                ================================== */}
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        toggleModule(
                                                            module.id
                                                        )
                                                    }
                                                    className="
                                                        rounded-lg
                                                        p-2
                                                        text-gray-300
                                                        transition
                                                        hover:bg-white/10
                                                        hover:text-white
                                                    "
                                                    aria-label={
                                                        isExpanded
                                                            ? "Collapse module"
                                                            : "Expand module"
                                                    }
                                                >
                                                    {isExpanded ? (
                                                        <ChevronUp
                                                            size={22}
                                                        />
                                                    ) : (
                                                        <ChevronDown
                                                            size={22}
                                                        />
                                                    )}
                                                </button>

                                            </div>
                                        </div>

                                        {/* =====================================
                                            LESSONS - ONLY WHEN OPEN
                                        ====================================== */}
                                        {isExpanded && (
                                            <div
                                                className="
                                                    border-t
                                                    border-[#2c2545]
                                                    px-5
                                                    pb-5
                                                "
                                            >

                                                {/* LESSON HEADER */}
                                                <div
                                                    className="
                                                        flex
                                                        items-center
                                                        justify-between
                                                        py-4
                                                    "
                                                >
                                                    <h4 className="font-semibold">
                                                        Lessons
                                                    </h4>
                                                </div>

                                                {/* NO LESSONS */}
                                                {lessons[module.id]
                                                    ?.length === 0 ? (
                                                    <p
                                                        className="
                                                            py-3
                                                            text-gray-400
                                                        "
                                                    >
                                                        No lessons available.
                                                    </p>
                                                ) : (
                                                    <div className="space-y-2">

                                                        {lessons[
                                                            module.id
                                                        ]?.map(
                                                            (
                                                                lesson: any,
                                                                lessonIndex: number
                                                            ) => (
                                                                <div
                                                                    key={
                                                                        lesson.id
                                                                    }
                                                                    className="
                                                                        flex
                                                                        items-center
                                                                        justify-between
                                                                        gap-4
                                                                        rounded-lg
                                                                        bg-[#241d35]
                                                                        p-4
                                                                        transition
                                                                        hover:bg-[#2a213d]
                                                                    "
                                                                >

                                                                    {/* LESSON INFO */}
                                                                    <div className="min-w-0">

                                                                        <div
                                                                            className="
                                                                                flex
                                                                                items-center
                                                                                gap-3
                                                                            "
                                                                        >

                                                                            {/* LESSON NUMBER */}
                                                                            <span
                                                                                className="
                                                                                    flex
                                                                                    h-8
                                                                                    w-8
                                                                                    shrink-0
                                                                                    items-center
                                                                                    justify-center
                                                                                    rounded-full
                                                                                    bg-purple-600/30
                                                                                    text-sm
                                                                                    font-semibold
                                                                                    text-purple-300
                                                                                "
                                                                            >
                                                                                {lessonIndex +
                                                                                    1}
                                                                            </span>

                                                                            {/* LESSON TITLE */}
                                                                            <p
                                                                                className="
                                                                                    font-medium
                                                                                    text-white
                                                                                "
                                                                            >
                                                                                {
                                                                                    lesson.title
                                                                                }
                                                                            </p>

                                                                        </div>

                                                                        {/* LESSON DURATION */}
                                                                        <p
                                                                            className="
                                                                                mt-2
                                                                                ml-11
                                                                                text-sm
                                                                                text-gray-400
                                                                            "
                                                                        >
                                                                            {
                                                                                lesson.duration
                                                                            }
                                                                        </p>

                                                                    </div>

                                                                    {/* LESSON ACTIONS */}
                                                                    {!isAdmin && lesson.is_preview && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                navigate(
                                                                                    `/courses/${course.id}/preview/lesson/${lesson.id}`
                                                                                )
                                                                            }
                                                                            className="
                                                                                shrink-0
                                                                                rounded-lg
                                                                                border
                                                                                border-emerald-500/30
                                                                                bg-emerald-500/10
                                                                                px-3
                                                                                py-1.5
                                                                                text-sm
                                                                                font-semibold
                                                                                text-emerald-300
                                                                                transition
                                                                                hover:bg-emerald-500/20
                                                                            "
                                                                        >
                                                                            Watch Free Preview
                                                                        </button>
                                                                    )}

                                                                    {isAdmin && (
                                                                        <div
                                                                            className="
                                                                                flex
                                                                                shrink-0
                                                                                gap-2
                                                                            "
                                                                        >

                                                                            {/* EDIT LESSON */}
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => {
                                                                                    setSelectedLesson(
                                                                                        lesson
                                                                                    );

                                                                                    setSelectedModuleId(
                                                                                        module.id
                                                                                    );

                                                                                    setShowLessonModal(
                                                                                        true
                                                                                    );
                                                                                }}
                                                                                className="
                                                                                    rounded-lg
                                                                                    bg-blue-600
                                                                                    px-3
                                                                                    py-1.5
                                                                                    text-sm
                                                                                    transition
                                                                                    hover:bg-blue-700
                                                                                "
                                                                            >
                                                                                Edit
                                                                            </button>

                                                                            {/* DELETE LESSON */}
                                                                            <button
                                                                                type="button"
                                                                                onClick={async () => {
                                                                                    const result = await Swal.fire({
                                                                                        icon: "warning",
                                                                                        title: "Delete Lesson?",
                                                                                        text: `Are you sure you want to delete "${lesson.title}"?`,
                                                                                        background: "#161122",
                                                                                        color: "#ffffff",
                                                                                        showCancelButton: true,
                                                                                        confirmButtonText: "Yes, Delete",
                                                                                        cancelButtonText: "Cancel",
                                                                                        confirmButtonColor: "#dc2626",
                                                                                        cancelButtonColor: "#374151",
                                                                                        reverseButtons: true,
                                                                                    });

                                                                                    if (!result.isConfirmed) {
                                                                                        return;
                                                                                    }

                                                                                    try {
                                                                                        await deleteLesson(lesson.id);

                                                                                        await loadLessons(module.id);

                                                                                        await Swal.fire({
                                                                                            icon: "success",
                                                                                            title: "Lesson Deleted!",
                                                                                            text: "The lesson has been deleted successfully.",
                                                                                            background: "#161122",
                                                                                            color: "#ffffff",
                                                                                            confirmButtonColor: "#6366f1",
                                                                                            timer: 1800,
                                                                                            showConfirmButton: false,
                                                                                        });

                                                                                    } catch (error: any) {
                                                                                        console.error(
                                                                                            "Delete lesson error:",
                                                                                            error
                                                                                        );

                                                                                        Swal.fire({
                                                                                            icon: "error",
                                                                                            title: "Delete Failed",
                                                                                            text:
                                                                                                error?.response?.data?.detail ||
                                                                                                "Unable to delete the lesson.",
                                                                                            background: "#161122",
                                                                                            color: "#ffffff",
                                                                                            confirmButtonColor: "#6366f1",
                                                                                        });
                                                                                    }
                                                                                }}
                                                                                className="
                                                                                    rounded-lg
                                                                                    bg-red-600
                                                                                    px-3
                                                                                    py-1.5
                                                                                    text-sm
                                                                                    transition
                                                                                    hover:bg-red-700
                                                                                "
                                                                            >
                                                                                Delete
                                                                            </button>

                                                                        </div>
                                                                    )}

                                                                </div>
                                                            )
                                                        )}

                                                    </div>
                                                )}

                                            </div>
                                        )}

                                    </div>
                                );
                            })
                        )}

                    </div>
                </div>

                {/* =========================================================
                    MODULE MODAL
                ========================================================== */}
                <ModuleModal
                    open={showModuleModal}
                    onClose={() =>
                        setShowModuleModal(false)
                    }
                >
                    <ModuleForm
                        initialData={selectedModule}
                        onSuccess={async (module) => {
                            try {
                                if (selectedModule) {
                                    await updateModule(
                                        selectedModule.id,
                                        module
                                    );

                                    await loadModules();

                                    setSelectedModule(null);
                                    setShowModuleModal(false);

                                    await Swal.fire({
                                        icon: "success",
                                        title: "Module Updated! 🎉",
                                        text: "Module has been updated successfully.",
                                        background: "#161122",
                                        color: "#ffffff",
                                        confirmButtonColor: "#6366f1",
                                        timer: 1800,
                                        showConfirmButton: false,
                                    });

                                } else {
                                    await createModule(
                                        id!,
                                        module
                                    );

                                    await loadModules();

                                    setSelectedModule(null);
                                    setShowModuleModal(false);

                                    await Swal.fire({
                                        icon: "success",
                                        title: "Module Added! 🎉",
                                        text: "New module has been added successfully.",
                                        background: "#161122",
                                        color: "#ffffff",
                                        confirmButtonColor: "#6366f1",
                                        timer: 1800,
                                        showConfirmButton: false,
                                    });
                                }

                            } catch (error: any) {
                                console.error(
                                    "Module Error:",
                                    error
                                );

                                Swal.fire({
                                    icon: "error",
                                    title: "Something went wrong",
                                    text:
                                        error?.response?.data?.detail ||
                                        "Unable to save module.",
                                    background: "#161122",
                                    color: "#ffffff",
                                    confirmButtonColor: "#6366f1",
                                });
                            }
                        }}
                    />
                </ModuleModal>

                {/* =========================================================
                    LESSON MODAL
                ========================================================== */}
                <ModuleModal
                    open={showLessonModal}
                    onClose={() => {
                        setShowLessonModal(false);
                        setSelectedLesson(null);
                    }}
                >
                    <LessonForm
                        initialData={selectedLesson}
                        onSuccess={async (lesson) => {
                            try {
                                if (selectedLesson) {
                                    await updateLesson(
                                        selectedLesson.id,
                                        lesson
                                    );

                                    await loadLessons(
                                        selectedModuleId
                                    );

                                    setSelectedLesson(null);
                                    setShowLessonModal(false);

                                    await Swal.fire({
                                        icon: "success",
                                        title: "Lesson Updated! 🎉",
                                        text: "Lesson has been updated successfully.",
                                        background: "#161122",
                                        color: "#ffffff",
                                        confirmButtonColor: "#6366f1",
                                        timer: 1800,
                                        showConfirmButton: false,
                                    });

                                } else {
                                    await createLesson(
                                        selectedModuleId,
                                        lesson
                                    );

                                    await loadLessons(
                                        selectedModuleId
                                    );

                                    setSelectedLesson(null);
                                    setShowLessonModal(false);

                                    await Swal.fire({
                                        icon: "success",
                                        title: "Lesson Added! 🎉",
                                        text: "New lesson has been added successfully.",
                                        background: "#161122",
                                        color: "#ffffff",
                                        confirmButtonColor: "#6366f1",
                                        timer: 1800,
                                        showConfirmButton: false,
                                    });
                                }

                            } catch (error: any) {
                                console.error(
                                    "Lesson Error:",
                                    error
                                );

                                Swal.fire({
                                    icon: "error",
                                    title: "Something went wrong",
                                    text:
                                        error?.response?.data?.detail ||
                                        "Unable to save lesson.",
                                    background: "#161122",
                                    color: "#ffffff",
                                    confirmButtonColor: "#6366f1",
                                });
                            }
                        }}
                    />
                </ModuleModal>

            </div>

            <Footer />
        </>
    );
};

export default CourseDetails;