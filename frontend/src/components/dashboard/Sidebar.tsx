import {
  FaHome,
  FaGraduationCap,
  FaSignOutAlt,
  FaUserGraduate,
  FaCreditCard,
  FaChartLine,
  FaFileInvoice,
  FaSearch,
  FaTrophy,
  FaHeart,
  FaTicketAlt,
  FaComments,
  FaKey,
  FaUndo,
} from "react-icons/fa";
import logo from "../../images/logo.png";

import { useNavigate, useLocation } from "react-router-dom";
import { Dispatch, SetStateAction } from "react";
import Swal from "sweetalert2";
import { useTranslation } from "react-i18next";

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: Dispatch<SetStateAction<boolean>>;
}

const Sidebar = ({
  collapsed,
}: SidebarProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();

  const user = JSON.parse(
    localStorage.getItem("user") || "{}"
  );

  const isAdmin = user.role === "admin";

  // =========================
  // LOGOUT CONFIRMATION
  // =========================
  const handleLogout = async () => {
    const result = await Swal.fire({
      icon: "warning",
      title: "Are you sure?",
      html: `
        <span style="color:#9ca3af">
          You will be logged out from your LearnyFy account.
        </span>
      `,
      background: "#141222",
      color: "#fff",

      showCancelButton: true,

      confirmButtonText: "Yes, Logout",
      cancelButtonText: "Cancel",

      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#374151",

      reverseButtons: true,

      customClass: {
        popup: "rounded-2xl",
        confirmButton: "rounded-lg",
        cancelButton: "rounded-lg",
      },
    });

    if (result.isConfirmed) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");

      await Swal.fire({
        icon: "success",
        title: "Logged Out",
        html: `
          <span style="color:#9ca3af">
            You have been logged out successfully.
          </span>
        `,
        background: "#141222",
        color: "#fff",
        iconColor: "#22c55e",

        timer: 1200,
        showConfirmButton: false,

        customClass: {
          popup: "rounded-2xl",
        },
      });

      navigate("/login", {
        replace: true,
      });
    }
  };

  // =========================
  // MENU ITEMS
  // =========================

  const menuItems = isAdmin
    ? [
        {
          section: t("navigation.main"),
          items: [
            {
              icon: <FaHome />,
              title: t("navigation.dashboard"),
              path: "/admin/dashboard",
            },
            {
              icon: <FaGraduationCap />,
              title: t("navigation.courseManagement"),
              path: "/admin/courses",
            },
            {
              icon: <FaUserGraduate />,
              title: t("navigation.students"),
              path: "/admin/students",
            },
            {
              icon: <FaCreditCard />,
              title: t("navigation.payments"),
              path: "/admin/payments",
            },
            {
              icon: <FaTicketAlt />,
              title: "Coupons",
              path: "/admin/coupons",
            },
            {
              icon: <FaComments />,
              title: "Discussions",
              path: "/admin/discussions",
            },
            {
              icon: <FaKey />,
              title: "Course access",
              path: "/admin/access",
            },
            {
              icon: <FaUndo />,
              title: "Refunds",
              path: "/admin/refunds",
            },
            {
              icon: <FaChartLine />,
              title: t("navigation.analytics"),
              path: "/admin/analytics",
            },
            {
              icon: <FaFileInvoice />,
              title: t("navigation.reports"),
              path: "/admin/reports",
            },
          ],
        },
      ]
    : [
        {
          section: t("navigation.main"),
          items: [
            {
              icon: <FaHome />,
              title: t("navigation.dashboard"),
              path: "/dashboard",
            },
            {
              icon: <FaGraduationCap />,
              title: t("navigation.myCourses"),
              path: "/dashboard/my-courses",
            },
            {
              icon: <FaCreditCard />,
              title: "Payments & refunds",
              path: "/dashboard/payments",
            },
            {
              icon: <FaSearch />,
              title: t("navigation.exploreCourses"),
              path: "/courses",
            },
          ],
        },

        {
          section: t("navigation.learning"),
          items: [
// {
//     icon: <FaPlayCircle />,
//     title: "Continue Learning",
//     path: "/dashboard/my-courses",
// },
            {
              icon: <FaChartLine />,
              title: t("navigation.progress"),
              path: "/dashboard/progress",
            },
            {
              icon: <FaHeart />,
              title: "Wishlist",
              path: "/dashboard/wishlist",
            },
            {
              icon: <FaTrophy />,
              title: t("navigation.certificates"),
              path: "/dashboard/certificates",
            },
          ],
        },

        // {
        //   section: "ACCOUNT",
        //   items: [
        //     {
        //       icon: <FaUser />,
        //       title: "Profile",
        //       path: "/dashboard/profile",
        //     },
        //     {
        //       icon: <FaCog />,
        //       title: "Settings",
        //       path: "/dashboard/settings",
        //     },
        //   ],
        // },
      ];

  // =========================
  // ACTIVE MENU
  // =========================

  const isMenuActive = (path: string) => {
    // Exact match for Dashboard
    if (path === "/dashboard" || path === "/admin/dashboard") {
      return location.pathname === path;
    }

    // Nested routes
    return location.pathname.startsWith(path);
  };

  return (
    <aside
      className={`
        dashboard-app-sidebar
        relative
        bg-[#141222]
        border-r
        border-white/10
        flex
        flex-col
        h-screen
        transition-all
        duration-300
        ease-in-out
        ${collapsed ? "w-20" : "w-72"}
      `}
    >
      {/* =========================
          HEADER
      ========================= */}

      <div
        className={`
          border-b
          border-white/10
          h-24
          flex
          items-center
          ${collapsed ? "justify-center" : "px-6"}
        `}
      >
        <button
          type="button"
          onClick={() => navigate(isAdmin ? "/admin/dashboard" : "/dashboard")}
          aria-label="Go to dashboard"
          className={`
            flex
            items-center
            rounded-xl
            text-left
            transition
            hover:opacity-90
            focus-visible:outline
            focus-visible:outline-2
            focus-visible:outline-offset-2
            focus-visible:outline-blue-400
            ${collapsed ? "" : "gap-3"}
          `}
        >
          <img
            src={logo}
            alt="LearnyFy"
            width={56}
            height={56}
            className="h-14 w-14 shrink-0 rounded-xl object-contain drop-shadow-md"
          />

          {!collapsed && (
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                LearnyFy
              </h2>

              <p className="text-xs text-gray-400">
                {t("navigation.learningPlatform")}
              </p>
            </div>
          )}
        </button>
      </div>

      {/* =========================
          MENU
      ========================= */}

      <div className="mx-2 flex-1 overflow-y-auto py-5 scrollbar-thin scrollbar-thumb-white/10">
        {menuItems.map((section, sectionIndex) => (
          <div
            key={sectionIndex}
            className="mb-6"
          >
            {/* Section Title */}

            {!collapsed && (
              <div className="px-4 mb-3">
                <span className="text-[11px] font-semibold tracking-wider text-gray-500">
                  {section.section}
                </span>
              </div>
            )}

            {/* Section Items */}

            {section.items.map((item, index) => {
              const isActive = isMenuActive(item.path);

              return (
                <button
                  key={index}
                  title={collapsed ? item.title : ""}
                  onClick={() => navigate(item.path)}
                  className={`
                    group
                    relative
                    mb-2
                    flex
                    items-center
                    gap-4
                    rounded-xl
                    py-3.5
                    transition-all
                    duration-300

                    ${
                      collapsed
                        ? "justify-center px-4"
                        : "justify-start px-5"
                    }

                    ${
                      isActive
                        ? "w-full bg-gradient-to-r from-blue-600 to-blue-500 text-white shadow-lg"
                        : "w-full text-gray-400 hover:bg-gray-100 hover:text-gray-900 dark:hover:bg-white/5 dark:hover:text-white"
                    }
                  `}
                >
                  <span
                    className={`
                      text-lg
                      transition-transform
                      duration-300
                      ${
                        !isActive
                          ? "group-hover:scale-110"
                          : ""
                      }
                    `}
                  >
                    {item.icon}
                  </span>

                  {!collapsed && (
                    <span className="font-medium text-md">
                      {item.title}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {/* =========================
          LOGOUT
      ========================= */}

      <div className="dashboard-app-footer border-t border-white/10 p-2">
        <button
          onClick={handleLogout}
          title={collapsed ? "Logout" : ""}
          className={`
            flex
            items-center
            justify-center
            gap-3
            bg-red-600
            font-semibold
            text-white
            transition-all
            duration-300
            hover:bg-red-700
            hover:shadow-lg

            ${
              collapsed
                ? "mx-auto h-12 w-12 rounded-xl"
                : "w-full rounded-xl py-3"
            }
          `}
        >
          <FaSignOutAlt />

          {!collapsed && (
            <span>Logout</span>
          )}
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;