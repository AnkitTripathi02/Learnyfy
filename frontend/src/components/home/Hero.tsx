import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaUsers,
  FaBookOpen,
  FaAward,
} from "react-icons/fa";
import HeroSearch from "./HeroSearch";
import { getSiteStats } from "../../api/siteStatsApi";
import type { SiteStats } from "../../api/siteStatsApi";

const HERO_IMAGE_BASE =
  "https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=65";

const HERO_IMAGE_SRC_SET = [
  `${HERO_IMAGE_BASE}&w=480 480w`,
  `${HERO_IMAGE_BASE}&w=768 768w`,
  `${HERO_IMAGE_BASE}&w=960 960w`,
  `${HERO_IMAGE_BASE}&w=1200 1200w`,
].join(", ");

const Hero = () => {
  const [stats, setStats] = useState<SiteStats | null>(null);
  const [statsError, setStatsError] = useState(false);

  useEffect(() => {
    let active = true;

    getSiteStats()
      .then((siteStats) => {
        if (active) setStats(siteStats);
      })
      .catch((error: unknown) => {
        console.error("Failed to load homepage statistics:", error);
        if (active) setStatsError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const formatCount = (count: number | undefined) =>
    count === undefined
      ? "—"
      : `${new Intl.NumberFormat("en", {
          notation: "compact",
          maximumFractionDigits: 1,
        }).format(count)}+`;

  return (
    <section
      id="home"
      className="home-hero hero-banner bg-gradient-to-r from-indigo-700 via-indigo-600 to-blue-500 text-white"
    >
      <div className="mx-auto flex min-h-[100vh] max-w-7xl items-center px-6 py-24">

        {/* Left */}
        <div className="w-full lg:w-1/2">

          <span className="home-hero-badge rounded-full bg-white/20 px-4 py-2 text-sm font-semibold">
            🚀 India's #1 Learning Platform
          </span>

          <h1 className="mt-8 text-5xl font-extrabold leading-tight text-slate-900 dark:text-white md:text-6xl">
            Master Programming
            <br />
            Build Your Career
          </h1>

          <p className="mt-6 max-w-xl text-lg text-indigo-100">
            Learn Full Stack Development, React, Python,
            Java, AI, Data Science and much more with
            industry-ready courses.
          </p>

          {/* Search */}
          <div className="mt-10">
            <HeroSearch />
          </div>

          {/* Buttons */}
          <div className="mt-10 flex flex-wrap gap-4">

            <Link
              to="/courses"
              className="rounded-xl bg-white px-8 py-4 font-semibold text-indigo-700 transition hover:scale-105"
            >
              Explore Courses
            </Link>

            <Link
              to="/login"
              className="home-hero-secondary rounded-xl border border-white px-8 py-4 font-semibold transition hover:bg-white hover:text-indigo-700"
            >
              Start Learning
            </Link>

          </div>

          {/* Stats */}

          <div className="mt-14 flex flex-wrap gap-5">
            <h2 className="sr-only">Learnyfy at a glance</h2>

            <div className="home-hero-stat flex items-center gap-3 rounded-xl bg-white/10 p-5 text-slate-900 dark:text-white backdrop-blur">
              <FaUsers className="text-3xl" />

              <div>
                <h3 className="text-2xl font-bold">
                  {formatCount(stats?.total_students)}
                </h3>

                <p className="text-indigo-100">
                  Students
                </p>
              </div>
            </div>

            <div className="home-hero-stat flex items-center gap-3 rounded-xl bg-white/10 p-5 text-slate-900 dark:text-white backdrop-blur">
              <FaBookOpen className="text-3xl" />

              <div>
                <h3 className="text-2xl font-bold">
                  {formatCount(stats?.total_courses)}
                </h3>

                <p className="text-indigo-100">
                  Courses
                </p>
              </div>
            </div>

            <div className="home-hero-stat flex items-center gap-3 rounded-xl bg-white/10 p-5 text-slate-900 dark:text-white backdrop-blur">
              <FaAward className="text-3xl" />

              <div>
                <h3 className="text-2xl font-bold">
                  95%
                </h3>

                <p className="text-indigo-100">
                  Success Rate
                </p>
              </div>
            </div>

          </div>
          {statsError && (
            <p className="mt-3 text-sm text-indigo-100">
              Live platform statistics are temporarily unavailable.
            </p>
          )}

        </div>

        {/* Right */}

        <div className="hidden w-1/2 justify-center lg:flex">

          <img
            src={`${HERO_IMAGE_BASE}&w=960`}
            srcSet={HERO_IMAGE_SRC_SET}
            sizes="(min-width: 1280px) 576px, (min-width: 1024px) 50vw, 100vw"
            alt="Learning"
            width="960"
            height="600"
            fetchPriority="high"
            loading="eager"
            decoding="async"
            className="aspect-[3/2] w-full max-w-xl rounded-3xl object-cover shadow-2xl"
          />

        </div>

      </div>
    </section>
  );
};

export default Hero;