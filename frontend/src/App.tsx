import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import Navbar from "./components/navbar/Navbar";
import About from "./components/about/About";

function App() {
  return (
    <BrowserRouter>
      <Navbar />
      <Toaster position="top-right" closeButton duration={4000} />
      <Routes>
        <Route path="/about" element={<About />} />
        <Route path="*" element={null} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;