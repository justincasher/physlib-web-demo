// A suggested copy edit, shown in place: `del` is the current text, struck through, and
// `ins` is the text suggested instead. Either can be left out, for a pure insertion or
// deletion. Text that is not changing stays outside the component.
//   Create a library<Redline del="," ins=" which is" /> useful to physicists.
// To accept a suggestion, replace the component with its `ins`; to reject it, with its `del`.
export default function Redline({ del, ins }) {
  return (
    <span className="redline">
      {del && <del>{del}</del>}
      {ins && <ins>{ins}</ins>}
    </span>
  );
}
