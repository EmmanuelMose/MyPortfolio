import Navbar from "../components/navbar/Navbar";
import About from "../components/about/About";
import Projects from "../components/projects/Projects";
import Certifications from "../components/certifications/Certifications";
import Experience from "../components/experience/Experience";
import Technologies from "../components/technologies/Technologies";
import Contact from "../components/contact/Contact";
import CommunityMoments from "../components/community-moments/CommunityMoments";
import Education from "../components/education/Education";

const LandingPage = () => {
  return (
    <div className="landing-page">
      <Navbar />
      <About />
      <Projects />
      <Certifications />
      <Experience />
      <Technologies />
      <Contact />
      <CommunityMoments />
      <Education />
    </div>
  );
};

export default LandingPage;