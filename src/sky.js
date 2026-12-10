import * as THREE from 'three';

export function createSky(sunDir) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sunDir: { value: sunDir.clone().normalize() } },
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = normalize(position); vec4 p = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * p; gl_Position.z = gl_Position.w * 0.99999; }`,
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 horizon = vec3(0.86, 0.66, 0.52);
        vec3 mid = vec3(0.32, 0.50, 0.78);
        vec3 top = vec3(0.07, 0.18, 0.50);
        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.20, h));
        col = mix(col, top, smoothstep(0.12, 0.85, h));
        float sd = max(dot(d, normalize(sunDir)), 0.0);
        vec3 warm = vec3(1.0, 0.55, 0.22);
        col += warm * pow(sd, 5.0) * 0.55 + warm * pow(sd, 36.0) * 0.55;
        col += vec3(1.0, 0.93, 0.8) * pow(sd, 1400.0) * 9.0;
        col = mix(col, horizon * 0.92, smoothstep(0.0, -0.12, d.y));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(40000, 48, 24), mat);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}
