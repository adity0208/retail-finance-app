export function art(k) {
  let j = k % 4
  return (
    '<svg aria-hidden=true viewBox="0 0 100 100" stroke-linejoin="round" stroke-width="2" stroke="' +
    ['#9c322b', '#573481', '#204576', '#914719'][j] +
    '">' +
    [
      '<path fill="#df5748" d="M38 8Q50 35 62 8L77 14 94 52 81 58 68 35 79 88Q50 94 21 88L32 35 19 58 6 52 23 14Z"/><path fill="none" stroke="#ffcf62" stroke-width="4" d="M35 11Q50 42 65 11M50 26V44M24 82Q50 88 76 82"/><path stroke="ivory" stroke-width="5" stroke-dasharray="4 10" d="M34 54H70M34 69H70"/>',
      '<path fill="#523780" d="M26 8H76L84 85Q52 96 17 86Z"/><path fill="#8661b9" d="M24 17Q62 34 84 9L87 49Q61 80 14 67Z"/><path fill="none" stroke="#ffcb59" stroke-width="5" d="M17 61Q60 73 84 43M27 15H74M20 80Q50 89 81 80"/><path stroke="white" stroke-width="4" stroke-dasharray="3 10" d="M30 37H77M29 49H69"/>',
      '<path fill="#5197ce" d="M36 10L17 18 3 45 21 54 27 44 25 86Q50 92 75 86L73 44 79 54 97 45 83 18 64 10Z"/><path fill="#234978" d="M35 11L40 5H60L65 11 62 29 50 23 38 29ZM56 36H69V48L62 52 56 48ZM50 23V88"/><path stroke="white" stroke-width="4" stroke-dasharray="3 10" d="M50 35V80"/>',
      '<path fill="#ffb329" d="M36 12L17 21 3 44 21 54 26 47 25 84H75L74 47 79 54 97 44 83 21 64 12Q50 33 36 12Z"/><g fill="#914719"><circle cx="38" cy="42" r="7"/><circle cx="62" cy="42" r="7"/><circle cx="50" cy="53" r="17"/></g><path stroke="white" stroke-width="5" d="M42 50H46M54 50H58M46 60H54"/>',
    ][j] +
    '</svg>'
  )
}
