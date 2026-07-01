# TODO

## Kasir: Button Tambah Member mengikuti tampilan/logic di Member
- [ ] Analisis implementasi `btnTambahMember` & modal di `assets/js/modules/pages/kasir.js`.
- [ ] Bandingkan dengan implementasi modal `Tambah/Edit/Detail` di `assets/js/modules/pages/member.js`.
- [ ] Update `kasir.js` agar:
  - [ ] helper membership (seedHargaMembershipIfMissing, getMembershipTypesFromSettings, membershipPriceFor) konsisten
  - [ ] modal add member memakai struktur & validasi seperti di `member.js`
  - [ ] auto-price update saat membership type berubah
  - [ ] saat submit: refresh dropdown member, set `selMember`, dan `renderCart()` seperti sebelumnya
- [ ] Jalankan aplikasi / reload dan lakukan test manual: tambah member dari kasir.

