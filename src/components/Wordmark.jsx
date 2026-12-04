// The Physlib text wordmark, as on physlib.io: "Phys" in the sans face and "lib" in
// the monospace face, tinted blue. Used wherever the name appears small.
export default function Wordmark() {
  return (
    <>
      <span className="sr-only">Physlib</span>
      <span aria-hidden="true">
        Phys<span className="wordmark-lib">lib</span>
      </span>
    </>
  );
}
