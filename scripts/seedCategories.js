const mongoose = require("mongoose");
const categoryModel = require("../models/categoryModel");
const subCategoryModel = require("../models/subCategoryModel");

// MongoDB connection string - update this to match your environment
const MONGO_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/syncsfer";

const categoriesData = [
  {
    name: "PROFESSIONAL SERVICES",
    subcategories: [
      {
        name: "Business & Consulting",
        skills: [
          "Startup & Entrepreneurship",
          "Business Strategy",
          "Management Consulting",
          "Financial Analysis",
          "Legal & Compliance Advice"
        ]
      },
      {
        name: "Marketing & Advertising",
        skills: [
          "Digital Marketing (SEO, SEM, Social Media)",
          "Content Marketing & Copywriting",
          "Brand Strategy",
          "Public Relations",
          "Email Marketing & Automation"
        ]
      },
      {
        name: "Administrative & Office",
        skills: [
          "Virtual Assistance",
          "Data Entry & Organization",
          "Project Coordination",
          "Customer Support",
          "Bookkeeping & Accounting"
        ]
      },
      {
        name: "Human Resources & Career",
        skills: [
          "Resume Review & Editing",
          "Career Coaching",
          "Interview Preparation",
          "Job Search Assistance"
        ]
      },
      {
        name: "Sales & Customer Relations",
        skills: [
          "Sales Coaching & Techniques",
          "Lead Generation & Prospecting",
          "CRM Management",
          "Customer Service Training"
        ]
      }
    ]
  },
  {
    name: "TECHNOLOGY & PROGRAMMING",
    subcategories: [
      {
        name: "Web Development",
        skills: [
          "Front-End (HTML, CSS, JavaScript)",
          "Back-End (Node.js, Python, PHP, Ruby on Rails)",
          "Full-Stack Development",
          "CMS (WordPress, Drupal)"
        ]
      },
      {
        name: "Software & App Development",
        skills: [
          "Mobile App Development (iOS, Android)",
          "Desktop Software Development",
          "Game Development (Unity, Unreal)",
          "API & Database Design"
        ]
      },
      {
        name: "Data & Analytics",
        skills: [
          "Data Entry & Cleaning",
          "Data Visualization (Tableau, Power BI)",
          "Machine Learning & AI",
          "Data Science & Statistical Analysis"
        ]
      },
      {
        name: "IT & Networking",
        skills: [
          "Cloud Computing (AWS, Azure, GCP)",
          "Cybersecurity & Ethical Hacking",
          "Server Administration & DevOps",
          "Network Setup & Troubleshooting"
        ]
      },
      {
        name: "QA & Testing",
        skills: [
          "Software Quality Assurance",
          "Test Automation (Selenium, Appium)",
          "Usability Testing"
        ]
      }
    ]
  },
  {
    name: "CREATIVE & DESIGN",
    subcategories: [
      {
        name: "Graphic Design",
        skills: [
          "Logo & Branding",
          "Print Design (Flyers, Brochures)",
          "Illustration & Drawing",
          "Vector Graphics (Adobe Illustrator)",
          "UX/UI Design"
        ]
      },
      {
        name: "Photography & Videography",
        skills: [
          "Portrait & Event Photography",
          "Video Editing & Production",
          "Photo Retouching & Manipulation",
          "Cinematography & Storyboarding"
        ]
      },
      {
        name: "Animation & Motion Graphics",
        skills: [
          "2D Animation",
          "3D Animation (Maya, Blender)",
          "Motion Graphics (After Effects)",
          "Stop-Motion Techniques"
        ]
      },
      {
        name: "Art & Crafts",
        skills: [
          "Painting (Oil, Watercolor, Acrylic)",
          "Sculpture & Pottery",
          "Woodworking & DIY Crafts",
          "Jewelry Making"
        ]
      },
      {
        name: "Music & Audio",
        skills: [
          "Music Composition & Production",
          "Instrument Lessons (Guitar, Piano, Violin)",
          "Audio Editing & Mixing",
          "Voice Acting & Vocal Training"
        ]
      }
    ]
  },
  {
    name: "WRITING & CONTENT",
    subcategories: [
      {
        name: "Copywriting & Editing",
        skills: [
          "Blog Writing",
          "Sales Copy & Landing Pages",
          "Proofreading & Grammar Checks",
          "Technical Writing & Manuals"
        ]
      },
      {
        name: "Creative Writing",
        skills: [
          "Fiction & Short Stories",
          "Poetry & Songwriting",
          "Scriptwriting & Screenwriting",
          "Ghostwriting"
        ]
      },
      {
        name: "Academic & Research",
        skills: [
          "Essay & Thesis Guidance",
          "Research Methodologies",
          "Citation & Formatting (APA, MLA, Chicago)",
          "Literature Review Assistance"
        ]
      },
      {
        name: "Translation & Localization",
        skills: [
          "Language Translation (Spanish, French, Chinese, etc.)",
          "Localization for Websites & Apps",
          "Subtitling & Transcription"
        ]
      }
    ]
  },
  {
    name: "EDUCATION & TUTORING",
    subcategories: [
      {
        name: "Languages",
        skills: [
          "ESL (English as a Second Language)",
          "Spanish, French, German, etc.",
          "Sign Language (ASL, BSL, etc.)",
          "Conversation Practice & Accent Reduction"
        ]
      },
      {
        name: "Academic Subjects",
        skills: [
          "Mathematics (Algebra, Calculus, Statistics)",
          "Sciences (Biology, Chemistry, Physics)",
          "Humanities (History, Literature, Philosophy)",
          "Test Prep (SAT, ACT, IELTS, TOEFL)"
        ]
      },
      {
        name: "Study Skills & Homework Help",
        skills: [
          "Time Management",
          "Note-Taking Techniques",
          "Research & Referencing",
          "Exam Strategies"
        ]
      },
      {
        name: "Professional Certifications",
        skills: [
          "PMP (Project Management Professional)",
          "IT Certifications (CompTIA, AWS, Cisco)",
          "Language Proficiency Tests (DELE, DELF)"
        ]
      }
    ]
  },
  {
    name: "HEALTH & WELLNESS",
    subcategories: [
      {
        name: "Fitness & Exercise",
        skills: [
          "Personal Training",
          "Yoga & Pilates",
          "Strength & Conditioning",
          "Aerobics & Zumba"
        ]
      },
      {
        name: "Nutrition & Diet",
        skills: [
          "Meal Planning & Prep",
          "Nutritional Counseling",
          "Weight Management",
          "Sports Nutrition"
        ]
      },
      {
        name: "Mindfulness & Mental Health",
        skills: [
          "Meditation & Mindfulness Techniques",
          "Stress Management",
          "Life Coaching & Motivation",
          "Counseling & Psychotherapy Support"
        ]
      },
      {
        name: "Lifestyle Coaching",
        skills: [
          "Holistic Health & Wellness",
          "Sleep Hygiene",
          "Habit Formation & Goal Setting"
        ]
      }
    ]
  },
  {
    name: "HOME & LIFESTYLE",
    subcategories: [
      {
        name: "Home Improvement & DIY",
        skills: [
          "Basic Carpentry",
          "Painting & Renovations",
          "Plumbing & Electrical Basics",
          "Furniture Restoration & Upcycling"
        ]
      },
      {
        name: "Housekeeping & Organization",
        skills: [
          "Decluttering & Minimalism",
          "Cleaning Hacks",
          "Storage Solutions",
          "Home Staging"
        ]
      },
      {
        name: "Gardening & Landscaping",
        skills: [
          "Lawn Care & Maintenance",
          "Organic Gardening",
          "Indoor Plants & Hydroponics",
          "Landscaping Design"
        ]
      },
      {
        name: "Cooking & Culinary Arts",
        skills: [
          "Baking & Pastry",
          "International Cuisine",
          "Meal Prepping & Healthy Cooking",
          "Food Presentation & Plating"
        ]
      }
    ]
  },
  {
    name: "FAMILY & PERSONAL DEVELOPMENT",
    subcategories: [
      {
        name: "Parenting & Childcare",
        skills: [
          "New Parent Coaching",
          "Early Childhood Education",
          "Babysitting & Nannying",
          "Parenting Strategies & Support"
        ]
      },
      {
        name: "Relationship & Life Coaching",
        skills: [
          "Marriage Counseling & Advice",
          "Conflict Resolution",
          "Self-Discovery & Personal Growth",
          "Emotional Intelligence"
        ]
      },
      {
        name: "Public Speaking & Communication",
        skills: [
          "Speech Writing",
          "Presentation Skills",
          "Debate & Argumentation",
          "Accent & Pronunciation Coaching"
        ]
      },
      {
        name: "Personal Finance",
        skills: [
          "Budgeting & Saving",
          "Investing Basics & Strategies",
          "Retirement Planning",
          "Debt Management"
        ]
      }
    ]
  },
  {
    name: "TRAVEL, LEISURE & CULTURE",
    subcategories: [
      {
        name: "Travel Planning & Advice",
        skills: [
          "Itinerary Creation",
          "Budget Travel Tips",
          "Cultural Immersion & Local Guides",
          "Adventure & Eco-Tourism"
        ]
      },
      {
        name: "Language & Cultural Exchange",
        skills: [
          "Cultural Etiquette & Customs",
          "Conversational Language Practice",
          "Study Abroad Assistance",
          "Cross-Cultural Communication"
        ]
      },
      {
        name: "Hobbies & Recreational Activities",
        skills: [
          "Board Games & Tabletop RPG",
          "Arts & Crafts Workshops",
          "Outdoor Activities (Hiking, Camping, Fishing)",
          "Urban Exploration"
        ]
      },
      {
        name: "Event Planning",
        skills: [
          "Party & Wedding Planning",
          "Festival & Corporate Event Organization",
          "Catering Coordination",
          "Venue Selection & Decor"
        ]
      }
    ]
  },
  {
    name: "COMMUNITY & VOLUNTEERING",
    subcategories: [
      {
        name: "Social Initiatives",
        skills: [
          "Non-Profit Project Support",
          "Fundraising & Charity Events",
          "Environmental & Conservation Efforts",
          "Community Outreach Programs"
        ]
      },
      {
        name: "Mentoring & Peer Support",
        skills: [
          "Youth Mentorship",
          "Career Guidance",
          "Senior Companion Programs",
          "Life Transition Coaching (retirement, relocation)"
        ]
      },
      {
        name: "Group Projects & Hackathons",
        skills: [
          "Collaborative Skill-Building",
          "Open-Source Projects",
          "Community Challenges & Problem-Solving",
          "Neighborhood Improvement Projects"
        ]
      },
      {
        name: "Social Entrepreneurship",
        skills: [
          "Impact Investing",
          "Community-Based Enterprises",
          "Sustainable Business Models",
          "Fair Trade & Ethical Products"
        ]
      }
    ]
  }
];

async function seedCategories() {
  try {
    // Connect to MongoDB
    await mongoose.connect(MONGO_URI);
    console.log("Connected to MongoDB");

    // Clear existing data (optional - comment out if you want to preserve existing data)
    console.log("Clearing existing categories and subcategories...");
    await subCategoryModel.deleteMany({});
    await categoryModel.deleteMany({});

    // Insert categories and subcategories
    const insertedCategories = [];
    
    for (const categoryData of categoriesData) {
      console.log(`Processing category: ${categoryData.name}`);
      
      // Create category
      const category = new categoryModel({
        name: categoryData.name,
        searchCount: 0
      });
      
      const savedCategory = await category.save();
      insertedCategories.push(savedCategory);
      
      // Create subcategories for this category
      const subcategoryIds = [];
      
      for (const subcategoryData of categoryData.subcategories) {
        console.log(`  Processing subcategory: ${subcategoryData.name}`);
        
        const subcategory = new subCategoryModel({
          name: subcategoryData.name,
          categoryId: savedCategory._id,
          searchedCnt: 0
        });
        
        const savedSubcategory = await subcategory.save();
        subcategoryIds.push(savedSubcategory._id);
      }
      
      // Update category with subcategory references
      savedCategory.subCategory = subcategoryIds;
      await savedCategory.save();
    }

    console.log("✅ Categories and subcategories seeded successfully!");
    console.log(`Inserted ${insertedCategories.length} categories`);
    
    // Display summary
    for (const category of insertedCategories) {
      const populatedCategory = await categoryModel.findById(category._id).populate("subCategory");
      console.log(`\n📁 ${populatedCategory.name}:`);
      for (const subcategory of populatedCategory.subCategory) {
        console.log(`  ├── ${subcategory.name}`);
      }
    }

  } catch (error) {
    console.error("❌ Error seeding categories:", error);
  } finally {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB");
  }
}

// Run the seed function
seedCategories();
