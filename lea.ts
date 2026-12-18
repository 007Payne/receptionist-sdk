// Independent SVG rig. Positions are in a 400 × 430 portrait coordinate system.
const eye = (
  flip: boolean,
) => `<g transform="translate(${flip ? 239 : 161} 155) scale(${flip ? -1 : 1} 1)">
 <path class="brow" d="M-25 -14Q-11 -31 17 -18Q22 -11 14 -13Q-7 -22 -25 -14" fill="#573034"/>
 <path d="M-22 0Q-10 -13 14 -3" fill="none" stroke="#c77660" opacity=".54" stroke-width="2"/>
 <g class="lids">
 <path d="M-20 1Q-1 -16 17 2Q-2 17 -20 1" fill="#fffaf4"/>
 <ellipse class="iris" cy="0" rx="9" ry="9" fill="url(#hazel)"/>
 <circle r="5.6" fill="#24172a"/><circle cx="${flip ? 3 : -3}" cy="-3.4" r="2.4" fill="white"/>
 <path d="M-25 -6Q-20 0 -15 -3Q2 -13 17 2Q-4 -9 -18 4Z" fill="#381e2b"/>
 <path d="M-17 4Q-9 10 0 9" stroke="#714142" fill="none" stroke-width="1.25"/></g>
 <path class="shut" d="M-23 -1Q-7 12 16 1" fill="none" stroke="#4d242b" stroke-width="3" stroke-linecap="round"/>
 <ellipse cx="-5" cy="25" rx="36" ry="22" fill="url(#blush)"/>
 <g fill="#b46b52" opacity=".55"><circle cx="-16" cy="20" r="1.2"/><circle cx="-3" cy="23" r=".9"/><circle cx="7" cy="19" r="1.1"/><circle cx="-11" cy="26" r=".8"/></g>
</g>`;
export function portrait() {
  const box = document.createElement("div");
  box.className = "portrait";
  box.setAttribute("aria-hidden", "true");
  box.innerHTML = `<svg viewBox="0 0 400 430" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <linearGradient id="lilac" x2="1" y2="1"><stop stop-color="#fff5ed"/><stop offset=".45" stop-color="#dfd5ff"/><stop offset="1" stop-color="#aba0f4"/></linearGradient>
 <radialGradient id="skin" cx=".35" cy=".35" r=".72"><stop stop-color="#ffe2c3"/><stop offset=".68" stop-color="#f8be99"/><stop offset="1" stop-color="#de886d"/></radialGradient>
 <radialGradient id="blush"><stop stop-color="#ef786c" stop-opacity=".68"/><stop offset="1" stop-color="#ee7b6f" stop-opacity="0"/></radialGradient>
 <radialGradient id="hair" cx=".28" cy=".15" r=".82"><stop stop-color="#995442"/><stop offset=".55" stop-color="#573034"/><stop offset="1" stop-color="#291d31"/></radialGradient>
 <linearGradient id="hazel" x2=".2" y2="1"><stop stop-color="#35202c"/><stop offset="1" stop-color="#a46d39"/></linearGradient>
 <linearGradient id="neck" x2=".1" y2=".9"><stop stop-color="#af534a"/><stop offset=".7" stop-color="#efa681"/><stop offset="1" stop-color="#ffd1aa"/></linearGradient>
 <linearGradient id="silk" x2=".4" y2="1"><stop stop-color="#ffffff"/><stop offset="1" stop-color="#eae1f0"/></linearGradient>
 <linearGradient id="jacket" x2=".75" y2="1"><stop stop-color="#a591ff"/><stop offset=".62" stop-color="#6551d9"/><stop offset="1" stop-color="#392493"/></linearGradient>
 </defs>
 <rect width="400" height="430" fill="url(#lilac)"/>
 <circle cx="212" cy="226" r="173" fill="#fffbef" opacity=".51"/>
 <path d="M-30 320Q72 190 34 71M16 251Q11 174 -37 161M21 205Q71 186 76 139M31 288Q111 219 85 213" fill="none" stroke="#9088bc" stroke-width="18" stroke-linecap="round" opacity=".33"/>
 <g fill="#fff" opacity=".8"><path d="M343 92v40m-20-20h40" stroke="white" stroke-width="1.5"/><circle cx="345" cy="166" r="5"/><circle cx="68" cy="119" r="5"/></g>
 <path fill="url(#hair)" d="M114 125C77 193 87 209 71 244S77 301 104 317Q190 362 301 309C375 266 287 207 296 137Z"/>
 <path fill="url(#neck)" d="M165 208L161 258L132 283L204 350L265 283L238 258L234 207Z"/>
 <path fill="url(#silk)" d="M121 271Q195 347 278 271L294 430H96Z"/>
 <path fill="none" stroke="#b17444" stroke-width="1.4" d="M159 255Q183 291 201 291Q226 288 242 255"/>
 <circle cx="201" cy="294" r="5" fill="#f3bc61" stroke="#b97844"/>
 <g class="shoulders"><path fill="url(#jacket)" d="M2 430L24 316Q34 292 147 260L196 430ZM398 430L378 316Q368 292 251 260L205 430Z"/>
 <path fill="#ad9aff" d="M156 244L95 286L119 304L92 319L196 430Z M244 244L305 286L281 304L308 319L205 430Z"/>
 <path fill="#8572f5" d="M156 244L122 277L196 430ZM244 244L277 277L205 430Z"/></g>
 <g class="head">
 <ellipse cx="198" cy="132" rx="105" ry="111" fill="url(#hair)"/>
 <ellipse cx="116" cy="166" rx="15" ry="25" fill="#e69a7f"/><ellipse cx="284" cy="166" rx="15" ry="25" fill="#e69a7f"/>
 <path d="M116 132Q111 68 199 58Q292 58 284 138L277 186C270 221 226 250 200 250S129 219 122 185Z" fill="url(#skin)"/>
 ${eye(false)}${eye(true)}
 <path d="M198 157Q198 175 191 181Q188 186 197 187" stroke="#d9896b" fill="none" stroke-width="1.65" stroke-linecap="round"/>
 <path d="M192 187Q202 194 210 184Q201 188 192 187" fill="#be6255" opacity=".67"/>
 <g class="lips" transform="translate(200 206)"><g class="jaw">
 <path d="M-29 -4Q-7 0 0 -2Q8 0 29 -4Q0 28 -29 -4" fill="#b63f50"/>
 <path d="M-25 -3Q0 4 25 -3Q0 21 -25 -3" fill="#671f36"/>
 <path d="M-22 -2Q0 3 22 -2Q11 5 0 5T-22 -2" fill="#fffefa"/>
 <path d="M-10 9Q0 4 10 9Q0 13 -10 9" fill="#ef7781"/></g></g>
 <g fill="none" stroke="#f8c569" stroke-width="3.1"><ellipse cx="114" cy="194" rx="7" ry="12"/><ellipse cx="286" cy="194" rx="7" ry="12"/></g>
 <path d="M203 56C184 110 110 105 109 159C90 106 108 28 186 23Q216 19 218 39Q277 18 305 105Q311 143 293 164C285 106 226 118 203 56" fill="url(#hair)"/>
 <g fill="none" stroke-linecap="round"><path d="M196 37C184 80 114 83 105 123M214 43C223 76 279 81 292 122" stroke="#b76749" stroke-width="4" opacity=".6"/>
 <path d="M187 40Q134 64 122 88M229 47Q265 54 277 83" stroke="#ed9864" stroke-width="2" opacity=".48"/>
 <path d="M149 93C87 144 153 197 123 217M262 100C307 134 253 190 277 215" stroke="#633439" stroke-width="3"/></g>
 </g></svg>`;
  return box;
}
