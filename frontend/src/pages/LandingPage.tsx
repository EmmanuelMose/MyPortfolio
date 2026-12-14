import Navbar from "../components/navbar/Navbar";
import About from "../components/about/About";
import Projects from "../components/projects/Projects";

const LandingPage = () => {
  return (
    <div className="landing-page">
      <Navbar />
      <About />
      <Projects />
    </div>
  );
};

export default LandingPage;