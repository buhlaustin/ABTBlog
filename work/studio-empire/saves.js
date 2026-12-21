const key = (i) => "studio-empire:v1:" + i;
export function load(i) {
  const s = JSON.parse(localStorage.getItem(key(i)));
  if (s && s.version !== 1) throw Error("Incompatible save");
  return s;
}
export function save(i, s) {
  localStorage.setItem(key(i), JSON.stringify(s));
}
export function remove(i) {
  localStorage.removeItem(key(i));
}
