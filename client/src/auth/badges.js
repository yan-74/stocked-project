// client/src/auth/badges.js

import startBadge from "../assets/Images/Badges/Stocked-Badge-Start.png";
import bronzeBadge from "../assets/Images/Badges/Stocked-Badge-Bronze.png";
import silverBadge from "../assets/Images/Badges/Stocked-Badge-Silver.png";
import goldBadge from "../assets/Images/Badges/Stocked-Badge-Gold.png";
import platBadge from "../assets/Images/Badges/Stocked-Badge-Plat.png";
import diamondBadge from "../assets/Images/Badges/Stocked-Badge-Diamond.png";
import rubyBadge from "../assets/Images/Badges/Stocked-Badge-Ruby.png";

export const BADGES = [
  { 
    key: "start", 
    label: "Start", 
    img: startBadge, 
    color: "#22c55e",
    description: "Welcome to Stocked! Earned by creating an account."
  },
  { 
    key: "bronze", 
    label: "Bronze", 
    img: bronzeBadge, 
    color: "#cd7f32",
    description: "Complete your first course: Stock Market Fundamentals."
  },
  { 
    key: "silver", 
    label: "Silver", 
    img: silverBadge, 
    color: "#c0c0c0",
    description: "Complete your second course: Liquidity Foundations."
  },
  { 
    key: "gold", 
    label: "Gold", 
    img: goldBadge, 
    color: "#ffd700",
    description: "Coming soon!"
  },
  { 
    key: "plat", 
    label: "Platinum", 
    img: platBadge, 
    color: "#e5e4e2",
    description: "Coming soon!"
  },
  { 
    key: "diamond", 
    label: "Diamond", 
    img: diamondBadge, 
    color: "#b9f2ff",
    description: "Coming soon!"
  },
  { 
    key: "ruby", 
    label: "Ruby", 
    img: rubyBadge, 
    color: "#ff1744",
    description: "Coming soon!"
  },
];