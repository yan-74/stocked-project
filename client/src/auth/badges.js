// This will probbaly be moved in another folder later on for the actual project
// For now for POC I'll keep it under auth/

import startBadge from "../assets/Images/Badges/Stocked-Badge-Start.png";
import bronzeBadge from "../assets/Images/Badges/Stocked-Badge-Bronze.png";
import silverBadge from "../assets/Images/Badges/Stocked-Badge-Silver.png";
import goldBadge from "../assets/Images/Badges/Stocked-Badge-Gold.png";
import platBadge from "../assets/Images/Badges/Stocked-Badge-Plat.png";
import diamondBadge from "../assets/Images/Badges/Stocked-Badge-Diamond.png";
import rubyBadge from "../assets/Images/Badges/Stocked-Badge-Ruby.png";

export const BADGES = [
  { key: "start", label: "Start", img: startBadge },
  { key: "bronze", label: "Bronze", img: bronzeBadge },
  { key: "silver", label: "Silver", img: silverBadge },
  { key: "gold", label: "Gold", img: goldBadge },
  { key: "plat", label: "Platinum", img: platBadge },
  { key: "diamond", label: "Diamond", img: diamondBadge },
  { key: "ruby", label: "Ruby", img: rubyBadge },
];
