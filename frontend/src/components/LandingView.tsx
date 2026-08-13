import React, { useEffect, useRef } from 'react';
import { NavTab } from '../types';

interface LandingViewProps {
  onExploreDemo: () => void;
  onConnectRepo: () => void;
  onRunPresetQuery: (query: string) => void;
  onSelectTab: (tab: NavTab) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onExploreDemo,
  onConnectRepo,
  onRunPresetQuery,
  onSelectTab,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // WebGL Background Shader Animation (Stitch Shader ANIMATION_2)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let animationFrameId: number;
    const gl = canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
    if (!gl) return;

    function syncSize() {
      if (!canvas) return;
      const w = canvas.clientWidth || 1280;
      const h = canvas.clientHeight || 720;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    }
    syncSize();

    const vs = `
attribute vec2 a_position;
varying vec2 v_texCoord;
void main() {
  v_texCoord = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`;

    const fs = `
precision highp float;
varying vec2 v_texCoord;
uniform float u_time;
uniform vec2 u_resolution;

float line(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
    return length(pa - ba * h);
}

void main() {
    vec2 uv = v_texCoord;
    vec2 p = (uv - 0.5) * vec2(u_resolution.x / u_resolution.y, 1.0);
    
    vec3 color = vec3(0.976, 0.973, 0.965); // Warm off-white
    
    // Grid lines
    vec2 grid = fract(uv * 40.0 + 0.02 * sin(u_time * 0.2));
    float lines = smoothstep(0.02, 0.0, grid.x) + smoothstep(0.02, 0.0, grid.y);
    color -= lines * 0.02;
    
    // Code graph network effect
    for(int i = 0; i < 8; i++) {
        float t = u_time * 0.1 + float(i) * 1.5;
        vec2 start = vec2(sin(t), cos(t * 0.8)) * 0.4;
        vec2 end = vec2(cos(t * 1.1), sin(t * 0.7)) * 0.4;
        
        float dist = line(p, start, end);
        float pulse = 0.5 + 0.5 * sin(u_time + float(i));
        color = mix(color, vec3(0.0, 0.33, 1.0), smoothstep(0.003, 0.0, dist) * 0.1 * pulse);
    }
    
    gl_FragColor = vec4(color, 1.0);
}`;

    function compileShader(type: number, src: string) {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }

    const vertShader = compileShader(gl.VERTEX_SHADER, vs);
    const fragShader = compileShader(gl.FRAGMENT_SHADER, fs);
    if (!vertShader || !fragShader) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vertShader);
    gl.attachShader(prog, fragShader);
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW
    );

    const pos = gl.getAttribLocation(prog, 'a_position');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);

    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uRes = gl.getUniformLocation(prog, 'u_resolution');

    function render(t: number) {
      syncSize();
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (uTime) gl.uniform1f(uTime, t * 0.001);
      if (uRes) gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      animationFrameId = requestAnimationFrame(render);
    }

    render(0);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <main className="flex-grow pt-[40px] flex flex-col bg-[#faf9f7] text-[#1a1c1b] min-h-screen">
      {/* Hero Section */}
      <section className="relative min-h-[780px] flex flex-col items-center justify-center px-4 py-16 border-b border-[#c4c7c7] overflow-hidden">
        {/* Shader Background Canvas */}
        <div className="absolute inset-0 z-0 opacity-25 pointer-events-none">
          <canvas ref={canvasRef} className="w-full h-full block" />
        </div>
        <div className="absolute inset-0 z-0 grid-bg opacity-40 pointer-events-none mix-blend-multiply"></div>

        {/* Hero Content */}
        <div className="relative z-10 max-w-4xl mx-auto text-center flex flex-col items-center">
          <div className="inline-flex items-center gap-2 border border-[#c4c7c7] bg-[#efeeec] px-2.5 py-1 mb-6">
            <span className="w-2 h-2 rounded-full bg-[#3a6753]"></span>
            <span className="font-mono text-xs text-[#444748]">v1.0.4 available</span>
          </div>

          <h1 className="font-sans text-4xl sm:text-5xl md:text-6xl font-bold text-black mb-6 tracking-tight max-w-3xl leading-[1.1]">
            Understand the system behind the code.
          </h1>

          <p className="font-sans text-base sm:text-lg text-[#444748] mb-10 max-w-2xl leading-relaxed">
            RepoMind turns unfamiliar repositories into searchable architecture, dependency maps, and change-impact insights.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <button
              onClick={onConnectRepo}
              className="bg-[#3e6b57] text-white font-mono text-xs font-semibold px-6 py-3 border border-transparent hover:bg-[#214f3d] transition-all flex items-center gap-2 w-full sm:w-auto justify-center tracking-wider"
            >
              <span className="material-symbols-outlined text-[16px]">account_tree</span>
              CONNECT A REPOSITORY
            </button>
            <button
              onClick={onExploreDemo}
              className="bg-transparent text-black font-mono text-xs font-semibold px-6 py-3 border border-black hover:bg-[#efeeec] transition-all flex items-center gap-2 w-full sm:w-auto justify-center tracking-wider"
            >
              <span className="material-symbols-outlined text-[16px]">explore</span>
              EXPLORE DEMO REPOSITORY
            </button>
          </div>
        </div>

        {/* Hero Visual Diagram Component */}
        <div className="relative z-10 w-full max-w-5xl mx-auto mt-16 h-72 border border-[#c4c7c7] bg-white/90 backdrop-blur-sm p-4 hidden md:block shadow-sm">
          <div className="absolute top-0 left-0 w-full h-7 border-b border-[#c4c7c7] bg-[#f4f3f1] flex items-center px-3 space-x-2">
            <div className="flex space-x-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-[#c4c7c7]"></div>
              <div className="w-2.5 h-2.5 rounded-full bg-[#c4c7c7]"></div>
              <div className="w-2.5 h-2.5 rounded-full bg-[#c4c7c7]"></div>
            </div>
            <span className="font-mono text-xs text-[#444748] ml-2">architecture-map.json</span>
          </div>

          <div className="relative w-full h-full mt-6">
            {/* SVG Lines */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">
              <path className="node-line" d="M 20 30 L 50 50" strokeDasharray="4 4"></path>
              <path className="node-line" d="M 80 30 L 50 50"></path>
              <path className="node-line" d="M 50 50 L 50 80"></path>
              <path className="node-line" d="M 20 30 L 80 30" opacity="0.5" strokeDasharray="2 2"></path>
            </svg>

            {/* Nodes */}
            <div 
              onClick={() => onSelectTab('architecture')} 
              className="absolute top-[25%] left-[20%] -translate-x-1/2 -translate-y-1/2 bg-[#faf9f7] border border-[#c4c7c7] p-3 w-32 cursor-pointer hover:border-[#537aff] transition-colors"
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span className="material-symbols-outlined text-[14px] text-[#444748]">person</span>
                <span className="font-mono text-xs font-bold">Users</span>
              </div>
              <div className="font-mono text-[9px] text-[#747878]">12 endpoints</div>
            </div>

            <div 
              onClick={() => onSelectTab('architecture')} 
              className="absolute top-[25%] left-[80%] -translate-x-1/2 -translate-y-1/2 bg-[#faf9f7] border border-[#c4c7c7] p-3 w-32 cursor-pointer hover:border-[#537aff] transition-colors"
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span className="material-symbols-outlined text-[14px] text-[#444748]">shopping_cart</span>
                <span className="font-mono text-xs font-bold">Orders</span>
              </div>
              <div className="font-mono text-[9px] text-[#747878]">8 endpoints</div>
            </div>

            <div 
              onClick={() => onSelectTab('architecture')} 
              className="absolute top-[50%] left-[50%] -translate-x-1/2 -translate-y-1/2 bg-[#e9e8e6] border-2 border-[#537aff] p-4 w-40 shadow-md z-10 cursor-pointer"
            >
              <div className="flex items-center gap-2 mb-1.5">
                <span className="material-symbols-outlined text-[16px] text-[#537aff]">hub</span>
                <span className="font-mono text-xs font-bold text-[#537aff]">API Gateway</span>
              </div>
              <div className="font-mono text-[10px] text-black">Routing &amp; Auth</div>
            </div>

            <div 
              onClick={() => onSelectTab('architecture')} 
              className="absolute top-[80%] left-[50%] -translate-x-1/2 -translate-y-1/2 bg-[#faf9f7] border border-[#c4c7c7] p-3 w-32 cursor-pointer hover:border-[#537aff] transition-colors"
            >
              <div className="flex items-center gap-1.5 mb-1">
                <span className="material-symbols-outlined text-[14px] text-[#444748]">key</span>
                <span className="font-mono text-xs font-bold">Auth</span>
              </div>
              <div className="font-mono text-[9px] text-[#747878]">OAuth2 / JWT</div>
            </div>
          </div>
        </div>
      </section>

      {/* Pipeline Section */}
      <section id="pipeline" className="py-16 px-4 md:px-8 border-b border-[#c4c7c7] bg-[#f4f3f1] relative">
        <div className="max-w-6xl mx-auto">
          <h2 className="font-sans text-xl font-bold mb-10 text-center text-black">The Processing Pipeline</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-4 relative">
            <div 
              onClick={() => onSelectTab('files')}
              className="flex flex-col items-center bg-white border border-[#c4c7c7] p-5 cursor-pointer hover:border-black transition-colors"
            >
              <div className="w-10 h-10 border border-[#c4c7c7] bg-[#e3e2e0] flex items-center justify-center mb-3">
                <span className="material-symbols-outlined">folder_open</span>
              </div>
              <h3 className="font-mono text-xs font-bold mb-1 text-black">1. Repository</h3>
              <p className="font-sans text-xs text-[#444748] text-center">Ingest Git history and raw files.</p>
            </div>

            <div 
              onClick={() => onSelectTab('symbols')}
              className="flex flex-col items-center bg-white border border-[#c4c7c7] p-5 cursor-pointer hover:border-black transition-colors"
            >
              <div className="w-10 h-10 border border-[#c4c7c7] bg-[#e3e2e0] flex items-center justify-center mb-3">
                <span className="material-symbols-outlined">account_tree</span>
              </div>
              <h3 className="font-mono text-xs font-bold mb-1 text-black">2. Structure</h3>
              <p className="font-sans text-xs text-[#444748] text-center">AST generation and structural mapping.</p>
            </div>

            <div 
              onClick={() => onSelectTab('dependencies')}
              className="flex flex-col items-center bg-white border border-[#537aff] p-5 ring-1 ring-[#537aff]/20 cursor-pointer"
            >
              <div className="w-10 h-10 border border-[#537aff] bg-[#dce1ff] text-[#001551] flex items-center justify-center mb-3">
                <span className="material-symbols-outlined">hub</span>
              </div>
              <h3 className="font-mono text-xs font-bold mb-1 text-[#001551]">3. Dependencies</h3>
              <p className="font-sans text-xs text-[#444748] text-center">Resolve internal and external calls.</p>
            </div>

            <div 
              onClick={() => onSelectTab('ask')}
              className="flex flex-col items-center bg-white border border-[#c4c7c7] p-5 cursor-pointer hover:border-black transition-colors"
            >
              <div className="w-10 h-10 border border-[#c4c7c7] bg-[#e3e2e0] flex items-center justify-center mb-3">
                <span className="material-symbols-outlined">database</span>
              </div>
              <h3 className="font-mono text-xs font-bold mb-1 text-black">4. Index</h3>
              <p className="font-sans text-xs text-[#444748] text-center">Build semantic vector space.</p>
            </div>

            <div 
              onClick={() => onSelectTab('ask')}
              className="flex flex-col items-center bg-white border border-[#c4c7c7] p-5 cursor-pointer hover:border-black transition-colors"
            >
              <div className="w-10 h-10 border border-[#c4c7c7] bg-[#3e6b57] text-white flex items-center justify-center mb-3">
                <span className="material-symbols-outlined">lightbulb</span>
              </div>
              <h3 className="font-mono text-xs font-bold mb-1 text-black">5. Understanding</h3>
              <p className="font-sans text-xs text-[#444748] text-center">Queryable intelligence ready.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Insights Bento Grid */}
      <section className="py-16 px-4 md:px-8 max-w-7xl mx-auto w-full">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Col: Repository Footprint */}
          <div className="lg:col-span-1 flex flex-col">
            <div 
              onClick={onExploreDemo}
              className="bg-white border border-[#c4c7c7] p-6 flex-1 flex flex-col hover:border-black cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 mb-6 border-b border-[#c4c7c7] pb-2">
                <span className="material-symbols-outlined text-[18px]">bar_chart</span>
                <h3 className="font-mono text-xs font-bold uppercase text-black">Repository Footprint</h3>
              </div>
              <div className="space-y-4 font-mono text-xs">
                <div className="flex justify-between items-end border-b border-[#c4c7c7]/50 pb-1">
                  <span className="text-[#444748]">Files</span>
                  <span className="text-black font-bold">1,284</span>
                </div>
                <div className="flex justify-between items-end border-b border-[#c4c7c7]/50 pb-1">
                  <span className="text-[#444748]">Classes</span>
                  <span className="text-black font-bold">534</span>
                </div>
                <div className="flex justify-between items-end border-b border-[#c4c7c7]/50 pb-1">
                  <span className="text-[#444748]">Functions</span>
                  <span className="text-black font-bold">3,421</span>
                </div>
                <div className="flex justify-between items-end border-b border-[#c4c7c7]/50 pb-1">
                  <span className="text-[#444748]">Languages</span>
                  <span className="text-black font-bold">5</span>
                </div>
              </div>
              <div className="mt-8 pt-4 flex gap-2 flex-wrap">
                <span className="px-2 py-1 bg-[#f4f3f1] border border-[#c4c7c7] font-mono text-[10px] text-[#444748]">TypeScript</span>
                <span className="px-2 py-1 bg-[#f4f3f1] border border-[#c4c7c7] font-mono text-[10px] text-[#444748]">Python</span>
                <span className="px-2 py-1 bg-[#f4f3f1] border border-[#c4c7c7] font-mono text-[10px] text-[#444748]">Go</span>
              </div>
            </div>
          </div>

          {/* Right Col: Questions & Answers */}
          <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Semantic Query Box */}
            <div 
              onClick={() => onRunPresetQuery("Where is authentication implemented?")}
              className="bg-white border border-[#c4c7c7] flex flex-col col-span-1 md:col-span-2 hover:border-[#537aff] cursor-pointer transition-colors"
            >
              <div className="bg-[#efeeec] border-b border-[#c4c7c7] px-4 py-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-[#444748]">chat</span>
                <span className="font-mono text-xs text-[#444748]">Semantic Query</span>
              </div>
              <div className="p-6">
                <div className="font-sans text-lg text-black border-l-2 border-[#537aff] pl-4 mb-4 font-medium">
                  "Where is authentication implemented?"
                </div>
                <div className="bg-[#f4f3f1] border border-[#c4c7c7] p-4 font-mono text-xs text-[#444748] leading-relaxed">
                  <span className="text-[#3e6b57] font-bold">Found in 3 primary locations:</span><br /><br />
                  <span className="text-black">1.</span> /services/auth/src/jwt.ts (Core token generation)<br />
                  <span className="text-black">2.</span> /api-gateway/middleware/auth.go (Request validation)<br />
                  <span className="text-black">3.</span> /frontend/lib/session.ts (Client state)<br />
                </div>
              </div>
            </div>

            {/* Execution Flow */}
            <div 
              onClick={() => onRunPresetQuery("What happens when a user places an order?")}
              className="bg-white border border-[#c4c7c7] flex flex-col hover:border-[#537aff] cursor-pointer transition-colors"
            >
              <div className="bg-[#efeeec] border-b border-[#c4c7c7] px-4 py-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-[#444748]">route</span>
                <span className="font-mono text-xs text-[#444748]">Execution Flow</span>
              </div>
              <div className="p-4">
                <div className="font-sans text-sm font-medium text-black mb-3">
                  "What happens when a user places an order?"
                </div>
                <div className="space-y-2 font-mono text-[10px]">
                  <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 bg-[#537aff]"></span> Controller -&gt; OrderService</div>
                  <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 bg-[#3e6b57]"></span> OrderService -&gt; InventoryCheck</div>
                  <div className="flex items-center gap-2"><span className="w-1.5 h-1.5 bg-[#ba1a1a]"></span> OrderService -&gt; PaymentGateway</div>
                </div>
              </div>
            </div>

            {/* Impact Analysis */}
            <div 
              onClick={() => onSelectTab('impact')}
              className="bg-white border border-[#c4c7c7] flex flex-col hover:border-[#537aff] cursor-pointer transition-colors"
            >
              <div className="bg-[#efeeec] border-b border-[#c4c7c7] px-4 py-2 flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px] text-[#444748]">hub</span>
                <span className="font-mono text-xs text-[#444748]">Impact Analysis</span>
              </div>
              <div className="p-4">
                <div className="font-sans text-sm font-medium text-black mb-3">
                  "Which services depend on PaymentService?"
                </div>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-[#e9e8e6] border border-[#c4c7c7] font-mono text-[10px]">CheckoutAPI</span>
                  <span className="px-2 py-1 bg-[#e9e8e6] border border-[#c4c7c7] font-mono text-[10px]">SubscriptionCron</span>
                  <span className="px-2 py-1 bg-[#e9e8e6] border border-[#c4c7c7] font-mono text-[10px]">RefundWorker</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="py-16 border-t border-[#c4c7c7] bg-[#efeeec] flex flex-col items-center justify-center text-center px-4">
        <h2 className="font-sans text-xl font-bold text-black mb-4">Stop guessing. Start understanding.</h2>
        <button
          onClick={onExploreDemo}
          className="bg-black text-white font-mono text-xs font-semibold px-8 py-3.5 border border-black hover:bg-[#2f3130] transition-all tracking-wider"
        >
          GET STARTED FOR FREE
        </button>
      </section>
    </main>
  );
};
