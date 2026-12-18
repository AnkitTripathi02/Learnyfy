import { useEffect, useState, ChangeEvent, FormEvent } from "react";
import {
    FaBolt,
    FaCommentDots,
    FaComments,
    FaEnvelope,
    FaHeart,
    FaLeaf,
    FaPaperPlane,
    FaRegClock,
    FaShieldAlt,
    FaUser,
} from "react-icons/fa";
import axios from "axios";
import { sendContactMessage } from "../../api/contactApi";

interface ContactFormProps {
    initialMessage?: string;
}

const ContactForm = ({ initialMessage = "" }: ContactFormProps) => {
    const [formData, setFormData] = useState(() => ({
        name: "",
        email: "",
        subject: "",
        message: initialMessage,
        website: "",
    }));
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (initialMessage) {
            setFormData((previous) => ({
                ...previous,
                message: initialMessage,
            }));
        }
    }, [initialMessage]);

    const handleInputChange = (
        e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        const { name, email, subject, message } = formData;

        const missingFields: string[] = [];
        if (!name.trim()) {
            missingFields.push("your name");
        } else if (name.trim().length < 2) {
            missingFields.push("a name of at least 2 characters");
        }
        if (!email.trim()) {
            missingFields.push("your email address");
        } else {
            const emailInput = e.currentTarget.querySelector<HTMLInputElement>(
                "#contact-email"
            );
            if (emailInput && !emailInput.checkValidity()) {
                missingFields.push("a valid email address");
            }
        }
        if (!subject.trim()) missingFields.push("a subject");
        if (message.trim().length < 10) {
            missingFields.push("a message of at least 10 characters");
        }

        if (missingFields.length > 0) {
            const Swal = (await import("sweetalert2")).default;
            const requiredText =
                missingFields.length === 1
                    ? missingFields[0]
                    : `${missingFields.slice(0, -1).join(", ")} and ${missingFields[missingFields.length - 1]}`;
            await Swal.fire({
                icon: "warning",
                title: "Please check your details",
                text: `Please enter ${requiredText}.`,
                confirmButtonColor: "#6366f1",
            });
            return;
        }

        const Swal = (await import("sweetalert2")).default;
        setSubmitting(true);
        try {
            await sendContactMessage({
                ...formData,
                name: name.trim(),
                email: email.trim(),
                subject,
                message: message.trim(),
            });
            await Swal.fire({
                icon: "success",
                title: "Message sent",
                text: "Thanks for reaching out. Our support team will get back to you.",
                confirmButtonColor: "#6366f1",
            });
            setFormData({ name: "", email: "", subject: "", message: "", website: "" });
        } catch (error: unknown) {
            const errorMessage = axios.isAxiosError<{
                message?: string;
                detail?: string;
            }>(error)
                ? error.response?.data?.message ||
                  error.response?.data?.detail ||
                  "Please try again in a little while."
                : "Please try again in a little while.";
            await Swal.fire({
                icon: "error",
                title: "Message not sent",
                text: errorMessage,
                confirmButtonColor: "#6366f1",
            });
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <section
            id="contact"
            className="home-contact-section relative overflow-hidden bg-[#07051a] px-4 pb-20 pt-10 font-sans sm:px-8 sm:pt-14"
        >
            <div className="pointer-events-none absolute -left-32 top-20 h-96 w-96 rounded-full bg-violet-700/25 blur-[100px]" />
            <div className="pointer-events-none absolute -right-32 bottom-8 h-96 w-96 rounded-full bg-indigo-600/20 blur-[100px]" />

            <div className="relative mx-auto max-w-6xl">
                <div className="home-contact-card grid overflow-hidden rounded-[2rem] border border-violet-400/25 bg-[#0b0921] shadow-[0_0_70px_rgba(87,48,255,0.16)] animate-contact-enter motion-reduce:animate-none lg:grid-cols-[1fr_1.02fr]">
                    <div className="home-contact-panel relative flex min-h-[590px] flex-col justify-between overflow-hidden bg-gradient-to-br from-[#100a31] via-[#0b0924] to-[#09071d] p-7 sm:p-10 lg:p-12">
                        <div className="pointer-events-none absolute -right-16 top-16 h-56 w-56 rounded-full bg-violet-700/20 blur-3xl animate-contact-glow motion-reduce:animate-none" />
                        <div className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-indigo-600/20 blur-3xl animate-contact-glow motion-reduce:animate-none" />

                        <div className="relative z-10">
                            <span className="group inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-4 py-2 text-xs font-semibold text-violet-200 shadow-[0_0_22px_rgba(124,58,237,0.15)]">
                                <FaEnvelope className="transition-transform duration-300 group-hover:rotate-12 motion-reduce:transform-none" />
                                Contact Us
                            </span>
                            <h1 className="mt-6 text-4xl font-extrabold leading-[1.05] tracking-tight text-white sm:text-5xl">
                                Let’s Get in
                                <span className="relative mt-1 block w-fit bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
                                    Touch
                                    <span className="absolute -bottom-2 left-0 h-1 w-4/5 origin-left -rotate-2 rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 animate-contact-underline motion-reduce:animate-none" />
                                </span>
                            </h1>
                            <p className="mt-7 max-w-sm text-sm leading-6 text-indigo-100/70">
                                Have a question, suggestion, or need help? We’d love to hear from you. Our team is here to support you on your learning journey.
                            </p>
                        </div>

                        <div
                            aria-hidden="true"
                            className="relative mx-auto my-4 flex h-48 w-full max-w-sm items-center justify-center sm:h-52"
                        >
                            <div className="absolute h-44 w-44 rounded-full bg-violet-600/25 blur-3xl" />
                            <svg
                                viewBox="0 0 360 220"
                                className="absolute inset-0 h-full w-full text-violet-400/70"
                                fill="none"
                            >
                                <path
                                    d="M37 145c15-46 78-64 111-43 27 17 10 54-13 43-16-8-4-38 27-44 32-6 69 5 102-17"
                                    className="animate-contact-trail motion-reduce:animate-none"
                                    stroke="currentColor"
                                    strokeDasharray="5 7"
                                    strokeLinecap="round"
                                    strokeWidth="1.5"
                                />
                            </svg>
                            <div className="absolute right-[12%] top-[10%] animate-contact-plane motion-reduce:animate-none">
                                <FaPaperPlane className="rotate-[18deg] text-3xl text-violet-300 drop-shadow-[0_0_16px_rgba(167,139,250,0.8)]" />
                            </div>
                            <div className="absolute bottom-5 left-1/2 -translate-x-1/2">
                                <div className="relative h-28 w-48 animate-contact-float motion-reduce:animate-none">
                                    <div className="absolute inset-0 rounded-[1.6rem] border border-violet-200/30 bg-gradient-to-br from-violet-500 via-indigo-600 to-[#5427dd] shadow-[0_18px_40px_rgba(79,45,210,0.5)]">
                                    </div>
                                <div className="absolute -top-10 left-1/2 flex h-24 w-32 -translate-x-1/2 items-center justify-center rounded-xl border border-indigo-200/70 bg-gradient-to-br from-white via-indigo-100 to-violet-200 shadow-xl animate-contact-letter motion-reduce:animate-none">
                                    <FaPaperPlane className="rotate-[-12deg] text-4xl text-indigo-600 drop-shadow-md" />
                                </div>
                                <div className="absolute inset-x-0 bottom-0 h-16 overflow-hidden rounded-b-[1.6rem]">
                                    <div className="absolute -left-4 -top-8 h-24 w-32 rotate-[35deg] border-r border-t border-violet-200/35 bg-gradient-to-br from-violet-300/40 to-indigo-500/10" />
                                    <div className="absolute -right-4 -top-8 h-24 w-32 -rotate-[35deg] border-l border-t border-violet-200/35 bg-gradient-to-bl from-violet-300/35 to-indigo-500/10" />
                                </div>
                                </div>
                            </div>
                            <span className="absolute left-[17%] top-[22%] h-3 w-3 rounded-full bg-violet-400 shadow-[0_0_18px_rgba(167,139,250,0.9)]" />
                            <span className="absolute bottom-[13%] right-[17%] h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_15px_rgba(103,232,249,0.9)]" />
                            <div className="absolute bottom-0 right-[2%] h-20 w-20 animate-contact-float motion-reduce:animate-none [animation-delay:1.2s]">
                                <div className="absolute bottom-0 left-0 h-3 w-16 rounded-md bg-gradient-to-r from-violet-500 to-indigo-400 shadow-[0_4px_12px_rgba(109,76,255,0.35)]" />
                                <div className="absolute bottom-3 left-2 h-3 w-14 rounded-md bg-gradient-to-r from-indigo-400 to-violet-300" />
                                <div className="absolute bottom-6 left-1 h-3 w-16 rounded-md bg-gradient-to-r from-violet-400 to-indigo-300" />
                                <div className="absolute bottom-9 right-1 h-7 w-7 rounded-b-lg border border-violet-200/30 bg-gradient-to-b from-indigo-300/80 to-violet-500/80" />
                                <FaLeaf className="absolute right-1 top-1 text-2xl text-emerald-300 drop-shadow-[0_0_8px_rgba(110,231,183,0.5)]" />
                                <FaLeaf className="absolute right-6 top-3 -rotate-45 text-xl text-emerald-400" />
                            </div>
                        </div>

                        <div className="relative z-10 space-y-4">
                            <a
                                href="mailto:learnyfy.official@gmail.com"
                                className="group flex items-center gap-4 rounded-2xl border border-violet-300/15 bg-white/[0.04] p-4 transition duration-300 hover:border-violet-300/40 hover:bg-violet-400/[0.08] hover:shadow-[0_12px_30px_rgba(124,58,237,0.16)] motion-safe:hover:-translate-y-1 motion-reduce:transform-none"
                            >
                                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-violet-300/20 bg-violet-500/20 text-lg text-violet-200 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6 motion-reduce:transform-none">
                                    <FaEnvelope />
                                </span>
                                <span className="min-w-0">
                                    <span className="block text-sm font-semibold text-white">Email Us</span>
                                    <span className="mt-1 block break-all text-sm text-indigo-100/65">
                                        learnyfy.official@gmail.com
                                    </span>
                                </span>
                            </a>
                            <div className="flex items-center gap-3 px-1 text-xs leading-5 text-indigo-100/55">
                                <FaRegClock className="shrink-0 text-violet-300" />
                                Help with courses, accounts, and payments.
                            </div>
                        </div>
                    </div>

                    <div className="home-contact-panel relative border-t border-violet-300/15 bg-gradient-to-br from-[#171438] via-[#11102c] to-[#0d0b24] p-6 sm:p-8 lg:border-l lg:border-t-0 lg:p-10">
                        <div className="pointer-events-none absolute right-0 top-0 h-64 w-64 rounded-full bg-violet-600/10 blur-3xl" />
                        <div className="relative">
                            <span className="inline-flex items-center gap-2 rounded-full border border-violet-400/25 bg-violet-500/10 px-4 py-2 text-xs font-semibold text-violet-200">
                                <FaBolt />
                                Send a Message
                            </span>
                            <h2 className="mt-5 text-3xl font-bold tracking-tight text-white">
                                Drop us a{" "}
                                <span className="bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
                                    Message
                                </span>
                            </h2>
                            <p className="mt-2 text-sm text-indigo-100/65">
                                We’ll reply to your enquiry by email.
                            </p>

                            <form noValidate onSubmit={handleSubmit} className="mt-7 space-y-4">
                                <div className="hidden" aria-hidden="true">
                                    <label htmlFor="contact-website">Website</label>
                                    <input
                                        id="contact-website"
                                        type="text"
                                        name="website"
                                        tabIndex={-1}
                                        autoComplete="off"
                                        value={formData.website}
                                        onChange={handleInputChange}
                                    />
                                </div>

                                <div className="grid gap-4 animate-contact-enter motion-reduce:animate-none [animation-delay:100ms] sm:grid-cols-2">
                                    <div className="group relative">
                                        <label htmlFor="contact-name" className="sr-only">Your name</label>
                                        <FaUser className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-violet-300/75 transition-transform duration-200 group-focus-within:scale-110 group-focus-within:text-violet-200 motion-reduce:transform-none" />
                                        <input
                                            id="contact-name"
                                            type="text"
                                            name="name"
                                            autoComplete="name"
                                            minLength={2}
                                            maxLength={100}
                                            required
                                            value={formData.name}
                                            onChange={handleInputChange}
                                            placeholder="Your Name"
                                            className="w-full rounded-xl border border-violet-300/20 bg-[#0c0a23]/70 py-3.5 pl-11 pr-4 text-sm text-white outline-none transition duration-200 placeholder:text-indigo-100/55 hover:border-violet-300/40 focus:-translate-y-0.5 focus:border-violet-400 focus:bg-[#0c0a23] focus:ring-4 focus:ring-violet-500/10 motion-reduce:transform-none"
                                        />
                                    </div>
                                    <div className="group relative">
                                        <label htmlFor="contact-email" className="sr-only">Your email</label>
                                        <FaEnvelope className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-violet-300/75 transition-transform duration-200 group-focus-within:scale-110 group-focus-within:text-violet-200 motion-reduce:transform-none" />
                                        <input
                                            id="contact-email"
                                            type="email"
                                            name="email"
                                            autoComplete="email"
                                            required
                                            value={formData.email}
                                            onChange={handleInputChange}
                                            placeholder="Your Email"
                                            className="w-full rounded-xl border border-violet-300/20 bg-[#0c0a23]/70 py-3.5 pl-11 pr-4 text-sm text-white outline-none transition duration-200 placeholder:text-indigo-100/55 hover:border-violet-300/40 focus:-translate-y-0.5 focus:border-violet-400 focus:bg-[#0c0a23] focus:ring-4 focus:ring-violet-500/10 motion-reduce:transform-none"
                                        />
                                    </div>
                                </div>

                                <div className="group relative animate-contact-enter motion-reduce:animate-none [animation-delay:200ms]">
                                    <label htmlFor="contact-subject" className="sr-only">Subject</label>
                                    <FaCommentDots className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-violet-300/75 transition-transform duration-200 group-focus-within:scale-110 group-focus-within:text-violet-200 motion-reduce:transform-none" />
                                    <select
                                        id="contact-subject"
                                        name="subject"
                                        required
                                        value={formData.subject}
                                        onChange={handleInputChange}
                                        className="w-full appearance-none rounded-xl border border-violet-300/20 bg-[#0c0a23]/70 py-3.5 pl-11 pr-10 text-sm text-slate-900 outline-none transition duration-200 hover:border-violet-300/40 focus:-translate-y-0.5 focus:border-violet-400 focus:bg-[#0c0a23] focus:ring-4 focus:ring-violet-500/10 motion-reduce:transform-none dark:text-white"
                                    >
                                        <option value="" disabled className="bg-white text-slate-500 dark:bg-slate-900 dark:text-slate-400">Subject</option>
                                        <option value="General question" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">💬 General question</option>
                                        <option value="Course enquiry" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">🎓 Course enquiry</option>
                                        <option value="Account support" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">👤 Account support</option>
                                        <option value="Payment support" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">💳 Payment support</option>
                                        <option value="Feedback" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">💡 Feedback</option>
                                        <option value="Other" className="bg-white text-slate-900 dark:bg-slate-900 dark:text-white">✨ Other</option>
                                    </select>
                                </div>

                                <div className="group relative animate-contact-enter motion-reduce:animate-none [animation-delay:300ms]">
                                    <label htmlFor="contact-message" className="sr-only">Your message</label>
                                    <FaPaperPlane className="pointer-events-none absolute left-4 top-5 text-violet-300/75 transition-transform duration-200 group-focus-within:scale-110 group-focus-within:text-violet-200 motion-reduce:transform-none" />
                                    <textarea
                                        id="contact-message"
                                        rows={3}
                                        name="message"
                                        required
                                        value={formData.message}
                                        onChange={handleInputChange}
                                        minLength={10}
                                        maxLength={3000}
                                        placeholder="Your Message"
                                        className="w-full resize-y rounded-xl border border-violet-300/20 bg-[#0c0a23]/70 py-4 pl-11 pr-4 text-sm text-white outline-none transition duration-200 placeholder:text-indigo-100/55 hover:border-violet-300/40 focus:-translate-y-0.5 focus:border-violet-400 focus:bg-[#0c0a23] focus:ring-4 focus:ring-violet-500/10 motion-reduce:transform-none"
                                    />
                                    <p className="mt-1 text-right text-xs text-indigo-100/45">
                                        {formData.message.length}/3000
                                    </p>
                                </div>

                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl border border-violet-200/30 bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500 px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_30px_rgba(104,55,230,0.35)] transition hover:scale-[1.01] hover:brightness-110 hover:shadow-[0_10px_38px_rgba(139,72,255,0.5)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 animate-contact-enter motion-reduce:animate-none [animation-delay:400ms] motion-reduce:transform-none"
                                >
                                    <span className="pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 to-transparent blur-[1px] animate-contact-shine motion-reduce:animate-none" />
                                    <FaPaperPlane className="transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-0.5 motion-reduce:transform-none" />
                                    {submitting ? "Sending your message..." : "Send Message"}
                                    {!submitting && <span aria-hidden="true">→</span>}
                                </button>

                                <div className="flex items-center gap-4 py-1 text-xs text-indigo-100/55">
                                    <span className="h-px flex-1 bg-violet-300/15" />
                                    or
                                    <span className="h-px flex-1 bg-violet-300/15" />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => window.dispatchEvent(new Event("learnyfy:open-support-chat"))}
                                    className="group flex w-full items-center justify-center gap-2 rounded-xl border border-violet-400/40 px-5 py-4 text-sm font-semibold text-violet-100 transition hover:-translate-y-0.5 hover:border-violet-300/70 hover:bg-violet-500/10 animate-contact-enter motion-reduce:animate-none [animation-delay:500ms] motion-reduce:transform-none"
                                >
                                    <FaComments className="text-violet-300 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6 motion-reduce:transform-none" />
                                    Chat with our support assistant
                                </button>

                            </form>
                        </div>
                    </div>
                </div>

                <div className="mx-auto mt-6 flex max-w-2xl flex-wrap items-center justify-center gap-x-7 gap-y-3 rounded-full border border-violet-300/15 bg-[#0c0a23]/75 px-6 py-4 text-xs text-indigo-100/70 shadow-[0_0_30px_rgba(86,55,200,0.08)] animate-contact-enter motion-reduce:animate-none [animation-delay:600ms]">
                    <span className="inline-flex items-center gap-2"><FaShieldAlt className="text-violet-400" /> Sent to the support inbox</span>
                    <span className="hidden h-4 w-px bg-violet-300/20 sm:block" />
                    <span className="inline-flex items-center gap-2"><FaBolt className="text-amber-300" /> Direct email support</span>
                    <span className="hidden h-4 w-px bg-violet-300/20 sm:block" />
                    <span className="inline-flex items-center gap-2"><FaHeart className="text-pink-400" /> Here to help</span>
                </div>
            </div>
        </section>
    );
};

export default ContactForm;
