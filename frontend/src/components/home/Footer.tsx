import { Link } from "react-router-dom";
import logo from "../../images/logo.png";

const Footer = () => {
  return (
    <footer
      id="site-footer"
      className="home-footer bg-[#0f172a] text-gray-400"
    >
      <div className="mx-auto max-w-7xl px-6 py-16">

        {/* Top */}
        <div className="grid gap-12 md:grid-cols-2 lg:grid-cols-4">

          {/* Logo */}
          <div>
            <div className="flex items-center gap-3">
              <img
                src={logo}
                alt=""
                aria-hidden="true"
                width={48}
                height={48}
                className="h-12 w-12 object-contain"
              />

              <h2 className="text-3xl font-bold text-white">
                LearnyFy
              </h2>
            </div>

            <p className="mt-5 leading-8">
              Learn programming, Full Stack Development,
              Artificial Intelligence, Cloud Computing,
              Data Science and many more technologies
              with industry-ready courses.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="mb-5 text-xl font-bold text-white">
              Quick Links
            </h3>

            <ul className="space-y-3">

              <li>
                <Link
                  to="/"
                  className="transition hover:text-indigo-400"
                >
                  Home
                </Link>
              </li>

              <li>
                <Link
                  to="/#courses"
                  className="transition hover:text-indigo-400"
                >
                  Courses
                </Link>
              </li>

              <li>
                <Link
                  to="/#categories"
                  className="transition hover:text-indigo-400"
                >
                  Categories
                </Link>
              </li>

              <li>
                <Link
                  to="/#about"
                  className="transition hover:text-indigo-400"
                >
                  About Us
                </Link>
              </li>

              <li>
                <Link
                  to="/contact"
                  className="transition hover:text-indigo-400"
                >
                  Contact
                </Link>
              </li>

            </ul>
          </div>

          {/* Popular Courses */}
          <div>

            <h3 className="mb-5 text-xl font-bold text-white">
              Popular Courses
            </h3>

            <ul className="space-y-3">

              <li className="cursor-pointer transition hover:text-white">
                React Development
              </li>

              <li className="cursor-pointer transition hover:text-white">
                Python Programming
              </li>

              <li className="cursor-pointer transition hover:text-white">
                Java Development
              </li>

              <li className="cursor-pointer transition hover:text-white">
                Artificial Intelligence
              </li>

              <li className="cursor-pointer transition hover:text-white">
                Data Science
              </li>

            </ul>

          </div>

          {/* Contact */}
          <div>

            <h3 className="mb-5 text-xl font-bold text-white">
              Contact
            </h3>

            <p>Email</p>

            <a href="mailto:learnyfy.official@gmail.com" className="mt-1 inline-block text-indigo-400 hover:text-indigo-300">
              learnyfy.official@gmail.com
            </a>

            <Link to="/contact" className="mt-4 block hover:text-white">
              Send us a message
            </Link>

          </div>

        </div>

        {/* Divider */}
        <hr className="my-10 border-gray-700" />

        {/* Bottom */}
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">

          <p className="text-sm">
            © {new Date().getFullYear()} LearnyFy.
            All Rights Reserved.
          </p>

          <div className="flex items-center gap-6 text-sm">

            <Link
              to="/privacy"
              className="transition hover:text-indigo-400"
            >
              Privacy Policy
            </Link>

            <Link
              to="/terms"
              className="transition hover:text-indigo-400"
            >
              Terms & Conditions
            </Link>

            <Link
              to="/faq"
              className="transition hover:text-indigo-400"
            >
              FAQ
            </Link>

          </div>

        </div>

      </div>
    </footer>
  );
};

export default Footer;