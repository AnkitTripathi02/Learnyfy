import Navbar from "../components/home/Navbar";
import Hero from "../components/home/Hero";
import Categories from "../components/home/Categories";
import FloatingCourses from "../components/home/FloatingCourses";
import WhyChooseUs from "../components/home/WhyChooseUs";
import Testimonials from "../components/home/Testimonials";
import ContactForm from "../components/home/ContactForm";
import Footer from "../components/home/Footer";
import ScrollToTop from "../components/common/ScrollToTop";

const Home = () => {
  return (
    <>
      <Navbar />

      <main className="home-page pt-16">

        {/* Hero */}
        <section>
          <Hero />
        </section>

        {/* Categories */}
        <section>
          <Categories />
        </section>

        {/* Floating Courses */}
        <section id="courses">
          <FloatingCourses />
        </section>

        {/* About */}
        <section
          id="about"
          className="home-about-section scroll-mt-24"
        >
          <WhyChooseUs />
          <Testimonials />
        </section>

        {/* Contact */}
        <section className="scroll-mt-24">
          <ContactForm />
        </section>

      </main>

      <ScrollToTop />
      <Footer />
    </>
  );
};

export default Home;