import "dotenv/config";
import bcrypt from "bcryptjs";
import db from "./db.js";
import {
  admins,
  registeredAdmins,
  heroProfile,
  heroSkills,
  socialLinks,
  projects,
  certifications,
  contact,
  setting,
  education,
  experience,
  technologies,
  communityMoments,
  pictorials,
  resume,
  activityLogs,
} from "./schema.js";

const seed = async () => {
  await db.delete(activityLogs);
  await db.delete(pictorials);
  await db.delete(communityMoments);
  await db.delete(technologies);
  await db.delete(experience);
  await db.delete(education);
  await db.delete(setting);
  await db.delete(contact);
  await db.delete(certifications);
  await db.delete(projects);
  await db.delete(socialLinks);
  await db.delete(heroSkills);
  await db.delete(heroProfile);
  await db.delete(resume);
  await db.delete(registeredAdmins);
  await db.delete(admins);

  const [invitedAdmin] = await db
    .insert(admins)
    .values({
      email: process.env.SUPER_ADMIN_EMAIL?.toLowerCase() || "emmanuelmose806@gmail.com",
      addedBy: null,
    })
    .returning();

  const superPassword = process.env.SUPER_ADMIN_PASSWORD || "Admin@12345";
  const passwordHash = await bcrypt.hash(superPassword, 10);

  await db.insert(registeredAdmins).values({
    adminEmailId: invitedAdmin.id,
    email: invitedAdmin.email,
    passwordHash,
    firstName: "Emmanuel",
    middleName: "Ongera",
    lastName: "Mose",
    phoneNumber: "+254718146250",
    role: "super_admin",
    canApproveDownloads: true,
    isActive: true,
    isCodeVerified: true,
  });

  await db.insert(heroProfile).values({
    fullName: "Emmanuel Ongera Mose",
    greeting: "Hi, I'm",
    bio: "Proactive and solution-oriented IT Support Specialist and Software Developer with practical experience in software development, networking infrastructure, technical support, hardware troubleshooting, system maintenance, and database management. Skilled in full-stack web development using React.js, Node.js, Express.js, and Django, with hands-on experience in LAN/WAN networking, structured cabling, router and switch configuration, and end-user support. Adept at building scalable software solutions that improve operational efficiency and user experience.",
    cvCloudinaryUrl:
      "https://res.cloudinary.com/demo/raw/upload/v1/portfolio/cv/emmanuel-mose-cv.pdf",
    cvUploadUrl:
      "https://drive.google.com/file/d/1PLACEHOLDER_EMMANUEL_CV/view",
    profileImageCloudinaryUrl:
      "https://res.cloudinary.com/demo/image/upload/v1/portfolio/profile/emmanuel-mose.png",
    profileImageUrl: "https://github.com/EmmanuelMose.png",
  });

  const skillTitles = [
    "React.js",
    "Node.js",
    "Express.js",
    "Django",
    "PostgreSQL",
    "MySQL",
    "C# / .NET",
    "Python",
    "Tailwind CSS",
    "UI/UX Design",
    "Cloud Computing (Azure)",
    "LAN/WAN Networking",
    "IT Support & Helpdesk",
    "Software Testing",
    "Data Science & Analytics",
  ];
  await db.insert(heroSkills).values(
    skillTitles.map((title, i) => ({
      title,
      displayOrder: i,
      isActive: true,
    }))
  );

  await db.insert(socialLinks).values([
    {
      platformName: "GitHub",
      platformIconCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/icons/github.png",
      platformIconUrl:
        "https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/github.svg",
      url: "https://github.com/EmmanuelMose",
      displayOrder: 0,
      isActive: true,
    },
    {
      platformName: "Email",
      platformIconCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/icons/email.png",
      platformIconUrl:
        "https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/gmail.svg",
      url: "mailto:emmanuelmose806@gmail.com",
      displayOrder: 1,
      isActive: true,
    },
    {
      platformName: "LinkedIn",
      platformIconCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/icons/linkedin.png",
      platformIconUrl:
        "https://cdn.jsdelivr.net/npm/simple-icons@v11/icons/linkedin.svg",
      url: "https://www.linkedin.com/in/emmanuel-mose",
      displayOrder: 2,
      isActive: false,
    },
  ]);

  await db.insert(projects).values([
    {
      title: "UchaguziHub",
      description:
        "AI-Powered University Voting System. A secure university voting platform integrating AI-assisted verification and election analytics to enhance transparency, security, and efficiency.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/projects/uchaguzihub.png",
      imageUrl: "",
      liveUrl: "https://uchaguzihub.example.com",
      githubUrl: "https://github.com/EmmanuelMose/uchaguzihub",
      techStack: "React.js, Node.js, Express.js, PostgreSQL, AI, Tailwind CSS",
      displayOrder: 0,
      isPublished: true,
    },
    {
      title: "VelvetStay",
      description:
        "Hotel Booking & Food Ordering Platform. A full-stack hospitality platform enabling room booking, food ordering, and reservation management.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/projects/velvetstay.png",
      imageUrl: "",
      liveUrl: "https://velvetstay.example.com",
      githubUrl: "https://github.com/EmmanuelMose/velvetstay",
      techStack: "React.js, Node.js, Express.js, PostgreSQL, Tailwind CSS",
      displayOrder: 1,
      isPublished: true,
    },
    {
      title: "VineCHMS",
      description:
        "Vine Church Management System — an AI-powered platform designed to streamline church administration, enhance member engagement, and automate ministry workflows for congregations of all sizes. Provides integrated tools for member management, communication, event coordination, and financial stewardship.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/projects/vinechms.png",
      imageUrl: "",
      liveUrl: "https://vinechms.example.com",
      githubUrl: "https://github.com/EmmanuelMose/vinechms",
      techStack:
        "React.js, Node.js, Express.js, PostgreSQL, AI, Tailwind CSS, Django",
      displayOrder: 2,
      isPublished: true,
    },
  ]);

  await db.insert(certifications).values([
    {
      title: "Full Stack Software Development",
      description:
        "Full Stack Software Development certification from Teach2Give covering React.js, Node.js, Express.js, PostgreSQL, and software engineering fundamentals.",
      issuer: "Teach2Give",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/certs/teach2give.png",
      imageUrl: "",
      displayOrder: 0,
    },
    {
      title: "Full Stack Software Development",
      description:
        "Full Stack Software Development certification from Power Learn Project Africa — MERN stack, Python, database management, and software engineering essentials.",
      issuer: "Power Learn Project Africa",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/certs/plp.png",
      imageUrl: "",
      displayOrder: 1,
    },
    {
      title: "Professional Foundations Certificate",
      description:
        "Professional Foundations certification from ALX Africa covering professional skills, communication, and career readiness.",
      issuer: "ALX Africa",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/certs/alx-foundations.png",
      imageUrl: "",
      displayOrder: 2,
    },
    {
      title: "Cybersecurity Basics",
      description:
        "Foundational certification in cybersecurity concepts, network security, and threat awareness.",
      issuer: "Self-paced / Online",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/certs/cybersecurity.png",
      imageUrl: "",
      displayOrder: 3,
    },
    {
      title: "Data Science",
      description:
        "Data Science program covering Python, data visualization, and analytics — ongoing.",
      issuer: "ALX Africa",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/certs/alx-datascience.png",
      imageUrl: "",
      displayOrder: 4,
    },
  ]);

  await db.insert(education).values([
    {
      institutionName:
        "Masinde Muliro University of Science and Technology (MMUST)",
      degreeOrCourse: "Bachelor of Science in Computer Science",
      description:
        "Focused on Software Engineering, Data Science, Cloud Computing, Machine Learning, Networking & Cabling. Active participant in hackathons and open-source projects.",
      startDate: "2023",
      endDate: "Present",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/education/mmust.png",
      imageUrl: "",
      displayOrder: 0,
    },
    {
      institutionName: "Ringa Boys High School",
      degreeOrCourse: "Kenya Certificate of Secondary Education (KCSE)",
      description: "Grade: B (66 points)",
      startDate: "2018",
      endDate: "2022",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/education/ringa.png",
      imageUrl: "",
      displayOrder: 1,
    },
    {
      institutionName: "Kiango Primary School",
      degreeOrCourse: "Kenya Certificate of Primary Education (KCPE)",
      description: "Marks: 329/500, Grade: B",
      startDate: "2007",
      endDate: "2017",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/education/kiango.png",
      imageUrl: "",
      displayOrder: 2,
    },
  ]);

  await db.insert(experience).values([
    {
      companyName: "Power Learn Project Africa",
      roleTitle: "Full Stack Software Development Program",
      description:
        "Completed a 16-week intensive training program specializing in MERN Stack Development. Acquired comprehensive skills in Python, Web Technologies, Database Management, and Software Engineering Essentials. Participated in modules covering Startup Building and Employability. Developed practical projects applying full-stack development principles in real-world scenarios.",
      startDate: "2025-11",
      endDate: "2026-02",
      displayOrder: 0,
    },
    {
      companyName: "Teach2Give",
      roleTitle: "Software Development Trainee",
      description:
        "Developed responsive web applications using React.js, HTML, CSS, and Tailwind CSS. Built and integrated backend APIs using Node.js and Express.js. Managed relational databases using PostgreSQL and SQL.",
      startDate: "2025-05",
      endDate: "2025-08",
      displayOrder: 1,
    },
    {
      companyName: "MMUST",
      roleTitle: "Industrial Training / IT Trainee",
      description:
        "Participated in networking infrastructure setup and maintenance. Assisted in computer hardware troubleshooting, repair, and preventive maintenance. Installed, configured, and maintained operating systems and software applications. Performed structured network cabling and LAN deployment activities. Configured routers, switches, and network devices. Provided technical support to staff and students resolving hardware, software, and network-related issues. Participated in Android and web application development projects. Assisted in maintenance of computer systems, printers, and office equipment.",
      startDate: "2024-06",
      endDate: "2024-09",
      displayOrder: 2,
    },
  ]);

  const techList = [
    "React.js",
    "Node.js",
    "Express.js",
    "Django",
    "PostgreSQL",
    "MySQL",
    "C#",
    ".NET Framework",
    "Python",
    "HTML",
    "CSS",
    "Tailwind CSS",
    "Figma",
    "Adobe XD",
    "Microsoft Azure",
    "Jest",
    "Cypress",
    "K6",
    "SPSS",
    "Adobe Creative Suite",
    "Canva",
  ];
  await db.insert(technologies).values(
    techList.map((name, i) => ({
      name,
      imageCloudinaryUrl: `https://res.cloudinary.com/demo/image/upload/v1/portfolio/tech/${name
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "-")}.png`,
      imageUrl: "",
      displayOrder: i,
    }))
  );

  await db.insert(communityMoments).values([
    {
      title: "Hackathon Participation",
      description:
        "Engaged in university hackathons collaborating with peers to prototype solutions under time pressure.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/community/hackathon.png",
      imageUrl: "",
      dateOfEvent: "2024",
      displayOrder: 0,
    },
    {
      title: "Open Source Contributions",
      description:
        "Contributed to open-source projects focusing on full-stack web development and tooling.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/community/opensource.png",
      imageUrl: "",
      dateOfEvent: "2024",
      displayOrder: 1,
    },
    {
      title: "Teach2Give Community",
      description:
        "Collaborated with the Teach2Give cohort on practical software development projects and peer learning sessions.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/community/teach2give.png",
      imageUrl: "",
      dateOfEvent: "2025",
      displayOrder: 2,
    },
  ]);

  await db.insert(pictorials).values([
    {
      category: "professional",
      title: "Profile Portrait",
      description: "Professional headshot.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/pictorials/profile.png",
      imageUrl: "",
      displayOrder: 0,
    },
    {
      category: "events",
      title: "Hackathon Moments",
      description: "Team photos from hackathons.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/pictorials/hackathon.png",
      imageUrl: "",
      displayOrder: 1,
    },
    {
      category: "community",
      title: "Community Engagement",
      description: "Community outreach and volunteer work.",
      imageCloudinaryUrl:
        "https://res.cloudinary.com/demo/image/upload/v1/portfolio/pictorials/community.png",
      imageUrl: "",
      displayOrder: 2,
    },
  ]);

  await db.insert(resume).values({
    fileCloudinaryUrl:
      "https://res.cloudinary.com/demo/raw/upload/v1/portfolio/resume/emmanuel-mose-cv.pdf",
    fileUrl:
      "https://drive.google.com/file/d/1PLACEHOLDER_EMMANUEL_CV/view",
    isActive: true,
  });

  await db.insert(setting).values([
    { settingKey: "max_admin_limit", settingValue: "5" },
    { settingKey: "site_title", settingValue: "Emmanuel Guru Portfolio" },
    {
      settingKey: "site_description",
      settingValue:
        "Portfolio of Emmanuel Ongera Mose — Full Stack Developer & IT Support Specialist.",
    },
    { settingKey: "contact_email", settingValue: "emmanuelmose806@gmail.com" },
    { settingKey: "contact_phone", settingValue: "+254718146250" },
  ]);

  await db.insert(contact).values({
    name: "Test Visitor",
    email: "visitor@example.com",
    phoneNumber: "+254700000000",
    message:
      "Hello Emmanuel, I came across your portfolio and would like to discuss a freelance project.",
    contactMethod: "email",
    status: "pending",
  });

  await db.insert(activityLogs).values({
    userType: "super_admin",
    userIdentifier: "env-super-admin",
    actionType: "SEED_DATABASE",
    actionDetails: "Database seeded from CV information",
    ipAddress: "127.0.0.1",
  });

  process.exit(0);
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});