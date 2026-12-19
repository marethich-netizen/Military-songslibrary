using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Diagnostics;
using System.Threading;

class GrooveServer {
    static readonly string Root = AppDomain.CurrentDomain.BaseDirectory;
    static readonly string Music = Path.Combine(Root, "music");
    static readonly string Parts = Path.Combine(Root, "music-parts");
    static readonly string Cache = Path.Combine(Music, "_bundled");
    static readonly List<string> BundledFiles = new List<string>();
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer();
    static readonly Dictionary<string,string> Types = new Dictionary<string,string> {
        {".html","text/html; charset=utf-8"}, {".css","text/css; charset=utf-8"},
        {".js","text/javascript; charset=utf-8"}, {".mp3","audio/mpeg"}
    };
    static string UrlPath(string file) {
        string relative = file.Substring(Root.Length).Replace('\\','/');
        string[] parts = relative.Split('/');
        for (int i=0;i<parts.Length;i++) parts[i] = Uri.EscapeDataString(parts[i]);
        return String.Join("/", parts);
    }
    static void UnpackParts() {
        if (!Directory.Exists(Parts)) return;
        foreach (string pack in Directory.GetFiles(Parts, "*.zip")) {
            string folder = Path.GetFullPath(Path.Combine(Cache, Path.GetFileNameWithoutExtension(pack)));
            string prefix = folder + Path.DirectorySeparatorChar;
            using (ZipArchive archive = ZipFile.OpenRead(pack)) {
                foreach (ZipArchiveEntry entry in archive.Entries) {
                    if (!String.Equals(Path.GetExtension(entry.FullName), ".mp3", StringComparison.OrdinalIgnoreCase)) continue;
                    string file = Path.GetFullPath(Path.Combine(folder, entry.FullName.Replace('/', Path.DirectorySeparatorChar)));
                    if (!file.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
                        throw new IOException("Invalid MP3 path in " + Path.GetFileName(pack));
                    Directory.CreateDirectory(Path.GetDirectoryName(file));
                    using (Stream source = entry.Open())
                    using (FileStream output = File.Create(file)) source.CopyTo(output);
                    BundledFiles.Add(file);
                }
            }
        }
    }
    static void SendHeader(Stream stream, string status, string type, long length, string extra) {
        byte[] header = Encoding.ASCII.GetBytes("HTTP/1.1 "+status+"\r\nContent-Type: "+type+
            "\r\nContent-Length: "+length+"\r\nConnection: close\r\n"+extra+"\r\n");
        stream.Write(header,0,header.Length);
    }
    static void Handle(object state) {
        using (TcpClient client = (TcpClient)state) {
            try {
                client.ReceiveTimeout = 5000;
                using (NetworkStream stream = client.GetStream()) {
                    StreamReader reader = new StreamReader(stream, Encoding.ASCII, false, 1024, true);
                    string first = reader.ReadLine();
                    if (String.IsNullOrEmpty(first)) return;
                    string[] request = first.Split(' ');
                    if (request.Length < 2) return;
                    bool head = request[0] == "HEAD";
                    string range = null, line;
                    while (!String.IsNullOrEmpty(line = reader.ReadLine())) {
                        if (line.StartsWith("Range:", StringComparison.OrdinalIgnoreCase)) range = line.Substring(6).Trim();
                    }
                    string url = Uri.UnescapeDataString(request[1].Split('?')[0]);
                    if (url == "/tracks.json") {
                        List<object> tracks = new List<object>();
                        Directory.CreateDirectory(Music);
                        List<string> files = new List<string>();
                        string cachePrefix = Cache + Path.DirectorySeparatorChar;
                        foreach (string file in Directory.GetFiles(Music, "*", SearchOption.AllDirectories)) {
                            if (!file.StartsWith(cachePrefix, StringComparison.OrdinalIgnoreCase)) files.Add(file);
                        }
                        files.AddRange(BundledFiles);
                        foreach (string file in files) {
                            if (String.Equals(Path.GetExtension(file), ".mp3", StringComparison.OrdinalIgnoreCase)) {
                                tracks.Add(new { title=Path.GetFileNameWithoutExtension(file), url=UrlPath(file), size=new FileInfo(file).Length });
                            }
                        }
                        byte[] data = Encoding.UTF8.GetBytes(Json.Serialize(tracks));
                        SendHeader(stream,"200 OK","application/json; charset=utf-8",data.Length,"Cache-Control: no-store\r\n");
                        if (!head) stream.Write(data,0,data.Length);
                        return;
                    }
                    string filePath = Path.GetFullPath(Path.Combine(Root, (url == "/" ? "index.html" : url.TrimStart('/')).Replace('/',Path.DirectorySeparatorChar)));
                    string type;
                    if (!filePath.StartsWith(Root, StringComparison.OrdinalIgnoreCase) ||
                        !Types.TryGetValue(Path.GetExtension(filePath).ToLowerInvariant(),out type) || !File.Exists(filePath)) {
                        SendHeader(stream,"404 Not Found","text/plain",0,""); return;
                    }
                    using (FileStream file = File.OpenRead(filePath)) {
                        long start=0, end=file.Length-1;
                        bool partial=false;
                        if (range != null && range.StartsWith("bytes=")) {
                            string[] bounds = range.Substring(6).Split('-');
                            long a,b;
                            if (bounds.Length==2 && Int64.TryParse(bounds[0],out a) && a>=0 && a<file.Length) {
                                start=a;
                                if (Int64.TryParse(bounds[1],out b)) end=Math.Min(b,end);
                                partial=end>=start;
                            }
                        }
                        long length = Math.Max(0,end-start+1);
                        string extra = "Accept-Ranges: bytes\r\n";
                        if (partial) extra += "Content-Range: bytes "+start+"-"+end+"/"+file.Length+"\r\n";
                        SendHeader(stream,partial?"206 Partial Content":"200 OK",type,length,extra);
                        if (head) return;
                        file.Position=start;
                        byte[] buffer=new byte[65536];
                        while (length>0) {
                            int read=file.Read(buffer,0,(int)Math.Min(buffer.Length,length));
                            if (read<=0) break;
                            stream.Write(buffer,0,read); length-=read;
                        }
                    }
                }
            } catch (Exception) { /* A browser may close a request while playing. */ }
        }
    }
    static void Main(string[] args) {
        Console.Title = "Groove Library";
        try {
            int port = 8765;
            foreach (string arg in args) {
                if (arg.StartsWith("--port=")) {
                    if (!Int32.TryParse(arg.Substring(7), out port) || port < 1 || port > 65535)
                        throw new ArgumentException("Invalid port.");
                }
            }
            string address = "http://127.0.0.1:" + port + "/";
            UnpackParts();
            TcpListener listener = new TcpListener(IPAddress.Loopback,port);
            listener.Start();
            Console.WriteLine("Groove Library  " + address);
            Console.WriteLine("Keep this window open. Press Ctrl+C to stop.");
            try { if (Array.IndexOf(args, "--no-browser") < 0) Process.Start(new ProcessStartInfo(address) { UseShellExecute=true }); }
            catch { Console.WriteLine("Open " + address + " in your browser."); }
            while (true) ThreadPool.QueueUserWorkItem(Handle, listener.AcceptTcpClient());
        } catch (Exception e) {
            Console.WriteLine("Could not start Groove Library: "+e.Message);
            Console.WriteLine("If the library is already open, close its window and try again.");
            Environment.ExitCode=1;
        }
    }
}
