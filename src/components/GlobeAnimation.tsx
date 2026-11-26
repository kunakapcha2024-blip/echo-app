import { useRef, useMemo, useEffect, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, Sphere, Stars, Html, Line, PerspectiveCamera } from "@react-three/drei";
import * as THREE from "three";
import * as d3 from "d3-geo";
import * as topojson from "topojson-client";
import { EchoPost, COUNTRIES } from "../types";
import { cn } from "../lib/utils";

interface GlobeAnimationProps {
  posts: EchoPost[];
  echoIsPaused: boolean;
  isDark: boolean;
  isActive: boolean;
}

// Function to calculate sphere position from lat/lng
// Standard mapping: (0,0) is at [0, 0, radius] (front)
function latLngToVector3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);

  return new THREE.Vector3(x, y, z);
}

function getPostSeed(id: string) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// Group posts and apply offsets for clustering
interface GroupedKite {
  post: EchoPost;
  groundPos: THREE.Vector3;
  kitePos: THREE.Vector3;
}

function Kite({ post, targetColor, isActive, groundPos, kitePos, isIsolated, onHover }: GroupedKite & { targetColor: string; isActive: boolean; isIsolated: boolean; onHover: (id: string | null) => void }) {
  const { camera } = useThree();
  const [visible, setVisible] = useState(false);
  const isHovered = isIsolated;
  const anchorRef = useRef<THREE.Mesh>(null);

  // Derive colors based on country and a time-based/seed-based loop
  const countryColors = useMemo(() => {
    const countryData = COUNTRIES.find(c => c.name === post.country);
    const primary = countryData?.color || '#4ECDC4';
    
    // Generate a set of alternate flag-like colors based on the primary
    // In a real app we'd have a palette, but here we'll derive some high-contrast variations
    // mostly using red, blue, green, white, yellow (typical flag colors)
    const seed = getPostSeed(post.id);
    const palette = [
      primary,
      '#FF0000', // Red
      '#0000FF', // Blue
      '#FFFFFF', // White
      '#FFFF00', // Yellow
      '#008000', // Green
    ];
    
    return palette;
  }, [post.country, post.id]);

  // Handle color looping
  const [activeColor, setActiveColor] = useState(countryColors[0]);
  
  useEffect(() => {
    const interval = setInterval(() => {
      const nextColor = countryColors[Math.floor(Math.random() * countryColors.length)];
      setActiveColor(nextColor);
    }, 3000 + (getPostSeed(post.id) % 2000)); // Varied loop duration
    
    return () => clearInterval(interval);
  }, [countryColors, post.id]);

  const displayColor = isHovered ? activeColor : activeColor; // Or keep primary when not hovered? user said "change color... randomly"

  useFrame(() => {
    if (!anchorRef.current) return;
    
    // Get current world position of the anchor point on the globe
    const worldPos = new THREE.Vector3();
    anchorRef.current.getWorldPosition(worldPos);
    
    // Camera position in world space
    const camPos = new THREE.Vector3();
    camera.getWorldPosition(camPos);
    
    const pointNormal = worldPos.clone().normalize();
    const camNormal = camPos.clone().normalize();
    const dot = pointNormal.dot(camNormal);
    
    // Tighter visibility check for cleaner horizon
    setVisible(dot > 0.25); 
  });

  const postStyle = useMemo(() => {
    const seed = getPostSeed(post.id);
    const styles = ['normal', 'italic'];
    const decors = ['none', 'underline'];
    
    // Determine random but stable styles
    const style = styles[(seed >> 2) % styles.length];
    const decor = decors[(seed >> 4) % decors.length];

    return {
      fontWeight: 100, // Strictly 100 weight for that thin look
      fontStyle: style,
      textDecoration: decor,
      letterSpacing: '0.04em'
    };
  }, [post.id]);

  return (
    <group>
      {/* Thread */}
      {visible && (
        <Line
          points={[groundPos, kitePos]}
          color={activeColor}
          lineWidth={isHovered ? 1.2 : 0.6}
          transparent
          opacity={isHovered ? 0.9 : 0.4}
        />
      )}
      
      {/* Kite Body/Anchor */}
      <mesh position={groundPos} ref={anchorRef}>
        <sphereGeometry args={[isHovered ? 0.006 : 0.004, 8, 8]} />
        <meshBasicMaterial color={activeColor} transparent opacity={isHovered ? 1 : 0.7} />
      </mesh>

      {/* Kite (Post) */}
      <Html
        position={kitePos}
        center
        distanceFactor={12}
        className={cn(
          "transition-all duration-500", 
          visible ? "opacity-100 scale-100" : "opacity-0 scale-50",
          "pointer-events-auto cursor-pointer"
        )}
        onPointerEnter={() => onHover(post.id)}
        onPointerLeave={() => onHover(null)}
      >
        <div 
          className={cn(
            "whitespace-normal transition-all select-none flex flex-col items-center gap-0.5 text-center leading-[1.05] font-sans",
            isHovered ? "scale-150 z-50" : "scale-100"
          )}
          style={{ 
            opacity: isActive && visible ? (isHovered ? 1 : 0.8) : 0,
            fontSize: isHovered ? '6.5pt' : '4.5pt',
            width: isHovered ? '100px' : '50px',
            color: activeColor,
            textShadow: targetColor === '#fff' 
              ? '0 0 1px rgba(0,0,0,1), 0 0 1.5px rgba(0,0,0,0.4)' 
              : '0 0 1px rgba(255,255,255,1), 0 0 1.5px rgba(255,255,255,0.4)',
            ...postStyle
          }}
        >
          {post.countryCode && (
            <img 
              src={`https://flagcdn.com/w20/${post.countryCode.toLowerCase()}.png`}
              className={cn(
                "object-cover rounded-none mb-0.5 transition-all",
                isHovered ? "w-[12px] h-[8px] opacity-100" : "w-[2.2px] h-[1.3px] opacity-50"
              )}
              alt=""
              referrerPolicy="no-referrer"
            />
          )}
          <span className={cn(
            "tracking-tighter transition-all opacity-80",
            isHovered && "leading-[1.2] opacity-100"
          )}>
            {post.text}
          </span>
        </div>
      </Html>
    </group>
  );
}

// Comprehensive country coordinates table (lat, lng)
const COUNTRY_COORDS: Record<string, [number, number]> = {
  "Afghanistan": [33.93, 67.70],
  "Albania": [41.15, 20.16],
  "Algeria": [28.03, 1.65],
  "Andorra": [42.50, 1.52],
  "Angola": [-11.20, 17.87],
  "Antigua": [17.06, -61.79],
  "Argentina": [-38.41, -63.61],
  "Armenia": [40.06, 45.03],
  "Australia": [-25.27, 133.77],
  "Austria": [47.51, 14.55],
  "Azerbaijan": [40.14, 47.57],
  "Bahamas": [25.03, -77.39],
  "Bahrain": [25.93, 50.63],
  "Barbados": [13.19, -59.54],
  "Belgium": [50.50, 4.46],
  "Belize": [17.18, -88.49],
  "Benin": [9.30, 2.31],
  "Bhutan": [27.51, 90.43],
  "Bolivia": [-16.29, -63.58],
  "Bosnia": [43.91, 17.67],
  "Botswana": [-22.32, 24.68],
  "Brazil": [-14.23, -51.92],
  "Brunei": [4.53, 114.72],
  "Bulgaria": [42.73, 25.48],
  "Burkina Faso": [12.23, -1.56],
  "Burundi": [-3.37, 29.91],
  "Cabo Verde": [16.00, -24.01],
  "Cambodia": [12.56, 104.99],
  "Cameroon": [7.36, 12.35],
  "Canada": [56.13, -106.34],
  "Central African Republic": [6.61, 20.93],
  "Chad": [15.45, 18.73],
  "Chile": [-35.67, -71.54],
  "China": [35.86, 104.19],
  "Colombia": [4.57, -74.29],
  "Comoros": [-11.64, 43.33],
  "Costa Rica": [9.74, -83.75],
  "Cote d'Ivoire": [7.53, -5.54],
  "Croatia": [45.10, 15.20],
  "Cuba": [21.52, -77.78],
  "Cyprus": [35.12, 33.42],
  "Czech Republic": [49.81, 15.47],
  "Denmark": [56.26, 9.50],
  "Djibouti": [11.82, 42.59],
  "Dominica": [15.41, -61.37],
  "Dominican Republic": [18.73, -70.16],
  "DR Congo": [-4.03, 21.75],
  "Ecuador": [-1.83, -78.18],
  "Egypt": [26.82, 30.80],
  "El Salvador": [13.79, -88.89],
  "Equatorial Guinea": [1.65, 10.26],
  "Eritrea": [15.17, 39.78],
  "Estonia": [58.59, 25.01],
  "Eswatini": [-26.52, 31.46],
  "Ethiopia": [9.14, 40.48],
  "Fiji": [-17.71, 178.06],
  "Finland": [61.92, 25.74],
  "France": [46.22, 2.21],
  "Gabon": [-0.80, 11.60],
  "Gambia": [13.44, -15.31],
  "Georgia": [42.31, 43.35],
  "Germany": [51.16, 10.45],
  "Ghana": [7.94, -1.02],
  "Greece": [39.07, 21.82],
  "Grenada": [12.11, -61.67],
  "Guatemala": [15.78, -90.23],
  "Guinea": [9.94, -9.69],
  "Guinea-Bissau": [11.80, -15.18],
  "Guyana": [4.86, -58.93],
  "Haiti": [18.97, -72.28],
  "Honduras": [15.20, -86.24],
  "Hungary": [47.16, 19.50],
  "Iceland": [64.96, -19.02],
  "India": [20.59, 78.96],
  "Indonesia": [-0.78, 113.92],
  "Iran": [32.42, 53.68],
  "Iraq": [33.22, 43.67],
  "Ireland": [53.41, -8.24],
  "Israel": [31.04, 34.85],
  "Italy": [41.87, 12.56],
  "Jamaica": [18.10, -77.29],
  "Japan": [36.20, 138.25],
  "Jordan": [30.58, 36.23],
  "Kazakhstan": [48.01, 66.92],
  "Kenya": [-0.02, 37.90],
  "Kiribati": [1.83, -157.36],
  "Kuwait": [29.31, 47.48],
  "Kyrgyzstan": [41.20, 74.76],
  "Laos": [19.85, 102.49],
  "Latvia": [56.87, 24.60],
  "Lebanon": [33.85, 35.86],
  "Lesotho": [-29.61, 28.23],
  "Libya": [26.33, 17.22],
  "Liechtenstein": [47.16, 9.55],
  "Lithuania": [55.16, 23.88],
  "Luxembourg": [49.81, 6.12],
  "Madagascar": [-18.76, 46.86],
  "Malawi": [-13.25, 34.30],
  "Malaysia": [4.21, 101.97],
  "Maldives": [3.20, 73.22],
  "Mali": [17.57, -3.99],
  "Malta": [35.93, 14.37],
  "Marshall Islands": [7.13, 171.18],
  "Mauritania": [21.00, -10.94],
  "Mauritius": [-20.34, 57.55],
  "Mexico": [23.63, -102.55],
  "Micronesia": [7.42, 150.55],
  "Moldova": [47.41, 28.36],
  "Monaco": [43.73, 7.42],
  "Mongolia": [46.86, 103.84],
  "Montenegro": [42.70, 19.37],
  "Morocco": [31.79, -7.09],
  "Mozambique": [-18.66, 35.52],
  "Namibia": [-22.95, 18.49],
  "Nauru": [-0.52, 166.93],
  "Nepal": [28.39, 84.12],
  "Netherlands": [52.13, 5.29],
  "New Zealand": [-40.90, 174.88],
  "Nicaragua": [12.86, -85.20],
  "Niger": [17.60, 8.08],
  "Nigeria": [9.08, 8.67],
  "North Macedonia": [41.60, 21.74],
  "Norway": [60.47, 8.46],
  "Oman": [21.51, 55.92],
  "Pakistan": [30.37, 69.34],
  "Palau": [7.51, 134.58],
  "Panama": [8.53, -80.78],
  "Papua New Guinea": [-6.31, 143.95],
  "Paraguay": [-23.44, -58.44],
  "Peru": [-9.19, -75.01],
  "Philippines": [12.87, 121.77],
  "Poland": [51.91, 19.14],
  "Portugal": [39.39, -8.22],
  "Qatar": [25.35, 51.18],
  "Romania": [45.94, 24.96],
  "Russia": [61.52, 105.31],
  "Rwanda": [-1.94, 29.87],
  "Saint Kitts": [17.35, -62.78],
  "Saint Lucia": [13.90, -60.97],
  "Saint Vincent": [12.98, -61.28],
  "Samoa": [-13.75, -172.10],
  "San Marino": [43.94, 12.45],
  "Sao Tome and Principe": [0.18, 6.61],
  "Saudi Arabia": [23.88, 45.07],
  "Senegal": [14.49, -14.45],
  "Serbia": [44.01, 21.00],
  "Seychelles": [-4.67, 55.49],
  "Sierra Leone": [8.46,-11.77],
  "Singapore": [1.35, 103.81],
  "Slovakia": [48.66, 19.69],
  "Slovenia": [46.15, 14.99],
  "Solomon Islands": [-9.64, 160.15],
  "Somalia": [5.15, 46.20],
  "South Africa": [-30.55, 22.93],
  "South Korea": [35.90, 127.76],
  "South Sudan": [6.87, 31.30],
  "Spain": [40.46, -3.74],
  "Sri Lanka": [7.87, 80.77],
  "Sudan": [12.86, 30.21],
  "Suriname": [3.91, -56.02],
  "Sweden": [60.12, 18.64],
  "Switzerland": [46.81, 8.22],
  "Syria": [34.80, 38.99],
  "Tajikistan": [38.86, 71.27],
  "Tanzania": [-6.36, 34.88],
  "Thailand": [15.87, 100.99],
  "Timor-Leste": [-8.87, 125.72],
  "Togo": [8.61, 0.82],
  "Tonga": [-21.17, -175.19],
  "Trinidad and Tobago": [10.69, -61.22],
  "Tunisia": [33.88, 9.53],
  "Turkey": [38.96, 35.24],
  "Turkmenistan": [38.96, 59.55],
  "Tuvalu": [-7.10, 177.64],
  "Uganda": [1.37, 32.29],
  "Ukraine": [48.37, 31.16],
  "United Arab Emirates": [23.42, 53.84],
  "United Kingdom": [55.37, -3.43],
  "United States": [37.09, -95.71],
  "Uruguay": [-32.52, -55.76],
  "Uzbekistan": [41.37, 64.58],
  "Vanuatu": [-15.37, 166.95],
  "Vatican City": [41.90, 12.45],
  "Venezuela": [6.42, -66.58],
  "Vietnam": [14.05, 108.27],
  "Yemen": [15.55, 48.51],
  "Zambia": [-13.13, 27.84],
  "Zimbabwe": [-19.01, 29.15],
};

function Globe({ isDark, posts, isActive, echoIsPaused }: { isDark: boolean; posts: EchoPost[]; isActive: boolean; echoIsPaused: boolean }) {
  const globeRef = useRef<THREE.Group>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  const [worldData, setWorldData] = useState<any>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json")
      .then(res => res.json())
      .then(data => {
        setWorldData(topojson.feature(data, data.objects.countries));
      });
  }, []);

  const texture = useMemo(() => {
    if (!worldData) return null;

    const canvas = document.createElement("canvas");
    canvas.width = 2048;
    canvas.height = 1024;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.fillStyle = "black";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const projection = d3.geoEquirectangular()
      .translate([canvas.width / 2, canvas.height / 2])
      .scale(canvas.width / (2 * Math.PI));

    const path = d3.geoPath(projection, ctx);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    path(worldData);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    textureRef.current = tex;
    return tex;
  }, [worldData]);

  // Handle rotation
  useFrame((state, delta) => {
    if (globeRef.current) {
      if (echoIsPaused) return;

      if (!isActive) {
        globeRef.current.rotation.y += delta * 0.12;
        globeRef.current.rotation.x = THREE.MathUtils.lerp(globeRef.current.rotation.x, 0, 0.05);
      } else {
        // Continuous slow rotation when active
        globeRef.current.rotation.y += delta * 0.08;
      }
    }
  });

  // Calculate clustered positions
  const radius = 2.5;
  const kites = useMemo(() => {
    const grouped: Record<string, EchoPost[]> = {};
    posts.forEach(p => {
      if (!grouped[p.country]) grouped[p.country] = [];
      grouped[p.country].push(p);
    });

    const kiteData: GroupedKite[] = [];
    Object.entries(grouped).forEach(([country, countryPosts]) => {
      const coords = COUNTRY_COORDS[country] || [0, 0];
      
      // Sort posts to ensure stable positioning
      const sortedPosts = [...countryPosts].sort((a, b) => a.id.localeCompare(b.id));
      
        sortedPosts.forEach((post, i) => {
          // Centered anchor point: all lines from a country start from the same point
          const groundPos = latLngToVector3(coords[0], coords[1], radius);
          
          // Spread echoes outward from anchor
          const angle = i * (2.39996 + (getPostSeed(post.id) % 100) / 1000);
          const distance = 0.4 + Math.sqrt(i + 1) * 1.5; 
          
          const latOffset = distance * 0.4 * Math.cos(angle);
          const lngOffset = distance * 1.2 * Math.sin(angle);
          
          // Stack heights
          const hOffset = 0.3 + (i * 0.45) + (getPostSeed(post.id) % 50 / 200);
          const kitePos = latLngToVector3(coords[0] + latOffset, coords[1] + lngOffset, radius + hOffset);
          
          kiteData.push({ post, groundPos, kitePos });
        });
    });
    return kiteData;
  }, [posts, radius]);

  return (
    <group ref={globeRef} scale={isActive ? 1 : 0.1} rotation={[0, 0, 0]} rotation-order="YXZ">
      {/* Main Sphere - Standard rotation for align with IDL at u=0 */}
      <Sphere args={[radius, 64, 64]}>
        <meshStandardMaterial 
          color={isDark ? "#050505" : "#f0f0f0"}
          roughness={0.7}
          metalness={0.2}
          transparent
          opacity={0.9}
        />
      </Sphere>

      {/* Borders Overlay - Matches main sphere mapping */}
      {texture && (
        <Sphere args={[radius + 0.005, 64, 64]}>
          <meshBasicMaterial 
            map={texture} 
            transparent 
            opacity={0.8}
            blending={THREE.AdditiveBlending}
          />
        </Sphere>
      )}

      {/* Atmospheric Glow */}
      <Sphere args={[radius * 1.08, 64, 64]}>
        <meshBasicMaterial 
          color="#ffffff" 
          transparent 
          opacity={0.03} 
          side={THREE.BackSide} 
        />
      </Sphere>

      {/* Echo Kites */}
      {kites.map((data) => (
        <Kite 
          key={data.post.id} 
          {...data}
          isActive={isActive}
          isIsolated={hoveredId === data.post.id}
          onHover={setHoveredId}
          targetColor={isDark ? "#fff" : "#000"} 
        />
      ))}
    </group>
  );
}

export function GlobeAnimation({ posts, echoIsPaused, isDark, isActive }: GlobeAnimationProps) {
  // We keep a mounted state to allow for fade out transitions if needed, 
  // but for raw performance, unmounting when not active is best.
  // Given the performance request, we'll unmount strictly.
  if (!isActive) return null;

  return (
    <div className={cn(
      "absolute inset-0 z-0 transition-opacity duration-1000 opacity-100"
    )}>
      <Canvas shadows camera={{ position: [0, 0, 8], fov: 40 }}>
        <PerspectiveCamera makeDefault position={[0, 0, 8]} fov={40} />
        <OrbitControls 
          enablePan={false} 
          enableZoom={true} 
          minDistance={4} 
          maxDistance={12}
          autoRotate={false}
          rotateSpeed={0.5}
          enableDamping={true}
          dampingFactor={0.1}
          makeDefault
        />
        <ambientLight intensity={isDark ? 0.3 : 0.6} />
        <pointLight position={[10, 10, 10]} intensity={1.5} />
        <pointLight position={[-10, -10, -10]} intensity={0.5} />
        <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
        <Globe isDark={isDark} posts={posts} isActive={isActive} echoIsPaused={echoIsPaused} />
      </Canvas>
    </div>
  );
}

