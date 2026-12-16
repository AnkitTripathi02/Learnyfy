import { useLocation } from "react-router-dom";
import Navbar from "../components/home/Navbar";
import ContactForm from "../components/home/ContactForm";
import Footer from "../components/home/Footer";

const Contact = () => {
  const location = useLocation();
  const initialMessage =
    typeof location.state?.message === "string"
      ? location.state.message.slice(0, 3000)
      : "";

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#07051a] pt-20">
        <ContactForm initialMessage={initialMessage} />
      </main>
      <Footer />
    </>
  );
};

export default Contact;
