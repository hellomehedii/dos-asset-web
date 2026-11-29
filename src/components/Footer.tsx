import { Link } from "react-router-dom";
import { Building2, Facebook, Twitter, Instagram, Linkedin, Youtube, MapPin, Phone, Mail } from "lucide-react";
import { useSiteSettings, useSocialLinks } from "@/hooks/useSiteSettings";

const iconMap: Record<string, any> = {
  Facebook,
  Twitter,
  Instagram,
  Linkedin,
  Youtube,
};

const brandColors: Record<string, string> = {
  Facebook: "#1877F2",
  Instagram: "#E4405F",
  Youtube: "#FF0000",
  Linkedin: "#0A66C2",
};

const Footer = () => {
  const { data: settings } = useSiteSettings();
  const { data: socialLinks } = useSocialLinks();

  return (
    <footer className="bg-navy text-white">

 

      {/* Bottom Bar - Copyright left, Social right */}
      <div className="container-custom py-6">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
           
             <p className="text-white/60 text-sm ">
             A sister concern of <a href="https://dhaka-open-studio.vercel.app/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">DOS GROUP</a>
            </p>
            
          </div>
          <div className="flex gap-3">
            {socialLinks?.map((social) => {
              const IconComponent = iconMap[social.icon] || Facebook;
              const brandColor = brandColors[social.icon];
              return (
                <a
                  key={social.id}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={social.platform}
                  className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
                >
                  <IconComponent className="w-5 h-5" style={brandColor ? { color: brandColor } : undefined} />
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
