import Navbar from "../components/navbar/Navbar";
import About from "../components/about/About";
import Projects from "../components/projects/Projects";
import Certifications from "../components/certifications/Certifications";
import Experience from "../components/experience/Experience";

const LandingPage = () => {
  return (
    <div className="landing-page">
      <Navbar />
      <About />
      <Projects />
      <Certifications />
      <Experience />
    </div>
  );
};

export default LandingPage;