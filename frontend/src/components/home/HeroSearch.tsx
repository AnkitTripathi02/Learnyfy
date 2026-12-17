import { useState } from "react";
import { FaSearch } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

const HeroSearch = () => {

  const navigate = useNavigate();

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");


const handleSearch = async () => {

    if (
        search.trim() === "" &&
        category === "" &&
        price === ""
    ) {
        const Swal = (await import("sweetalert2")).default;
        await Swal.fire({
            icon: "warning",
            title: "Search Required",
            html: `
                <div style="margin-top:8px">
                    <p style="
                        color:#CBD5E1;
                        font-size:16px;
                        line-height:1.6;
                        margin:0;
                    ">
                        Please enter a <b>course name</b> or select a
                        <b>category</b> or <b>price filter</b>.
                    </p>
                </div>
            `,
            background: "#0F172A",
            color: "#fff",
            width: 460,
            padding: "2rem",
            confirmButtonText: "Got it",
            confirmButtonColor: "#4F46E5",
            backdrop: `
                rgba(2,6,23,0.75)
                backdrop-filter: blur(8px)
            `,
            customClass: {
                popup: "rounded-[24px]",
                confirmButton: "rounded-xl px-8 py-3 text-base font-semibold",
            },
        });

        return;
    }

    const params = new URLSearchParams();

    if (search.trim()) {
        params.set("search", search.trim());
    }

    if (category) {
        params.set("category", category);
    }

    if (price) {
        params.set("price", price);
    }

    navigate(`/courses?${params.toString()}`);
};

  return (

    <div className="home-hero-search rounded-2xl border p-2 shadow-xl backdrop-blur-md">

      <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)_auto]">


        <input
          type="text"
          aria-label="Search courses"
          placeholder="Search Course..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="home-hero-search-control min-w-0 w-full rounded-xl border px-4 py-3 text-sm outline-none transition focus:ring-4 focus:ring-indigo-500/15"
        />


        <select
          aria-label="Filter by course category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="home-hero-search-control min-w-0 w-full rounded-xl border px-3 py-3 text-sm outline-none transition focus:ring-4 focus:ring-indigo-500/15"
        >
          <option value="">
            Select
          </option>

          <option value="Programming">
            Programming
          </option>

          <option value="Web Development">
            Web Development
          </option>

          <option value="AI">
            AI
          </option>

          <option value="Python">
            Python
          </option>

        </select>


        <select
          aria-label="Filter by course price"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          className="home-hero-search-control min-w-0 w-full rounded-xl border px-3 py-3 text-sm outline-none transition focus:ring-4 focus:ring-indigo-500/15"
        >
          <option value="">
            Select
          </option>

          <option value="Paid / Free">
            Paid / Free
          </option>

          <option value="Free">
            Free
          </option>

          <option value="Paid">
            Paid
          </option>

        </select>



        <button
          type="button"
          onClick={handleSearch}
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:-translate-y-0.5 hover:from-indigo-500 hover:to-violet-500 hover:shadow-lg sm:col-span-2 lg:col-span-1"
        >

          <FaSearch />
          Search

        </button>


      </div>

    </div>

  );

};


export default HeroSearch;