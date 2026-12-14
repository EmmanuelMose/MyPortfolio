import Navbar from "../components/navbar/Navbar";
import About from "../components/about/About";
import Projects from "../components/projects/Projects";
import Certifications from "../components/certifications/Certifications";

const LandingPage = () => {
  return (
    <div className="landing-page">
      <Navbar />
      <About />
      <Projects />
      <Certifications />
    </div>
  );
};

export default LandingPage;