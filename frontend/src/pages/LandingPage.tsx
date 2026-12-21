import Navbar from "../components/navbar/Navbar";
import About from "../components/about/About";
import Projects from "../components/projects/Projects";
import Certifications from "../components/certifications/Certifications";
import Experience from "../components/experience/Experience";
import Contact from "../components/contact/Contact";
import CommunityMoments from "../components/community-moments/CommunityMoments";
import Education from "../components/education/Education";
import Footer from "../components/footer/Footer";
import LiveChat from "../components/live-chat/LiveChat";

const LandingPage = () => {
  return (
    <div className="landing-page">
      <Navbar />
      <About />
      <Projects />
      <Certifications />
      <Experience />
      <CommunityMoments />
      <Education />
      <Contact />
      <Footer />
      <LiveChat />
    </div>
  );
};

export default LandingPage;