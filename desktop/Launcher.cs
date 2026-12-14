using System;
using System.IO;
using System.Diagnostics;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("佛山地铁三号线 · 离线乘车")]
[assembly: AssemblyCompany("PandaOu")]
[assembly: AssemblyProduct("Metro FS")]
[assembly: AssemblyVersion("1.0.0.0")]

internal static class Launcher {
    [STAThread]
    private static int Main(string[] args) {
        try {
            var folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "PandaOu", "MetroFS");
            Directory.CreateDirectory(folder);
            var assembly = Assembly.GetExecutingAssembly();
            var name = "ride-" + assembly.ManifestModule.ModuleVersionId.ToString("N") + ".html";
            var page = Path.Combine(folder, name);
            var temp = Path.Combine(folder, Path.GetRandomFileName());
            try {
                using (var stream = assembly.GetManifestResourceStream("ride.gz"))
                using (var unzip = new GZipStream(stream, CompressionMode.Decompress))
                using (var output = new FileStream(temp, FileMode.CreateNew, FileAccess.Write))
                    unzip.CopyTo(output);
                if (File.Exists(page)) File.Replace(temp, page, null);
                else File.Move(temp, page);
            } finally {
                if (File.Exists(temp)) File.Delete(temp);
            }
            if (args.Length == 1 && args[0] == "--extract-only") return 0;
            Process.Start(new ProcessStartInfo(page) { UseShellExecute = true });
            return 0;
        } catch (Exception ex) {
            MessageBox.Show("无法打开离线乘车页面。请检查本地存储空间和默认浏览器。\n" + ex.Message,
                "佛山地铁三号线", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
