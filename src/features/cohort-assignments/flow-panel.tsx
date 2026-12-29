import shared from "@/ui/data-screen.module.css";

/** "Alur penetapan": the four steps from waiting students to fixed groups. */
export function FlowPanel() {
  return (
    <section className={shared.panel}>
      <h2 className={shared.heading}>Alur penetapan</h2>
      <ol className={shared.flow}>
        <li>
          <b>Mahasiswa menunggu kelompok</b>
          <span>
            Mahasiswa aktif setiap tahapan yang belum punya kelompok pengasuhan
            menunggu penetapan pada periode akademik berjalan.
          </span>
        </li>
        <li>
          <b>Bentuk kelompok</b>
          <span>
            Pegawai UPK atau Kepala Unit mengunggah berkas berisi NIM dan nama
            kelompok, atau mengikuti kelas akademik, lalu dapat memindahkan
            anggota antarkelompok.
          </span>
        </li>
        <li>
          <b>Pilih pengasuh</b>
          <span>
            Satu pengasuh untuk setiap kelompok, diutamakan dari jurusan yang
            sama. Satu pengasuh boleh mengasuh lebih dari satu kelompok. Bisa
            diisi otomatis lalu disesuaikan.
          </span>
        </li>
        <li>
          <b>Tetapkan</b>
          <span>
            Pegawai UPK mengajukan, Kepala Unit menetapkan dengan nomor surat.
            Kelompok berlaku selama anggotanya ada di tahapan ini; perubahan
            pengasuh selanjutnya lewat penggantian pengasuh.
          </span>
        </li>
      </ol>
    </section>
  );
}
