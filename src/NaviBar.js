import React, { useState, useRef, useLayoutEffect } from "react";
import {
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Divider,
  Box,
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Stack
} from "@mui/material";
import MenuIcon from "@mui/icons-material/Menu";
import logo from "./logo.svg";
import Drawer from "@mui/material/Drawer";
import { makeStyles } from "@mui/styles";
import { Link, withRouter } from "react-router-dom";
import CardGiftcardIcon from "@mui/icons-material/CardGiftcard";
import InfoIcon from "@mui/icons-material/Info";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import CloseIcon from "@mui/icons-material/Close";
import HomeIcon from "@mui/icons-material/Home";
import { Icon } from "@iconify/react";
import DarkModeIcon from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";

const useStyles = makeStyles({
  list: {
    width: 250,
    fontSize: 10,
  },

  body: {
    backgroundColor: "white",
  },
});

const NaviBar = (props) => {
const {
  history,
  darkMode,
  setDarkMode,
} = props;
  const classes = useStyles();
const itemsList = [
  {
    text: "Home",
    icon: <HomeIcon />,
    onClick: () => {
      setOpen(false);
      history.push("/");
    },
  },
  {
    text: "Switch",
    icon: <Icon icon="mdi:nintendo-switch" width="24" />,
    onClick: () => {
      setOpen(false);
      history.push("/switch?platforms=Switch%2CSwitch+2");
    },
  },
  {
    text: "Playstation",
    icon: <Icon icon="bi:playstation" width="24" />,
    onClick: () => {
      setOpen(false);
      history.push("/playstation");
    },
  },
  {
    text: "Steam",
    icon: <Icon icon="bi:steam" width="24" />,
    onClick: () => {
      setOpen(false);
      history.push("/steam");
    },
  },
  {
    text: "Gift Cards",
    icon: <CardGiftcardIcon />,
    onClick: () => {
      setOpen(false);
      history.push("/giftcards");
    },
  },
  {
    text: "Pasabuy",
    icon: <Icon icon="mdi:package-variant-closed" width="24" />,
    onClick: () => {
      setOpen(false);
      history.push("/pasabuy");
    },
  },
  {
    text: "FAQ",
    icon: <InfoIcon />,
    onClick: () => {
      setOpen(false);
      history.push("/faq");
    },
  },
  {
    text: "Watchlist",
    icon: <NotificationsNoneIcon />,
    onClick: () => {
      setOpen(false);
      history.push("/watchlist");
    },
  },
  {
    text: darkMode ? "Dark Mode" : "Light Mode",
    icon: darkMode ? <DarkModeIcon /> : <LightModeIcon />,
    onClick: () => {
      setDarkMode((prev) => !prev);
    },
    isThemeToggle: true,
  },
    {
    text: "Flip",
    icon: <Icon icon="mdi:coin" width="24" />,
    onClick: () => {
      setOpen(false);
      history.push("/flip");
    },
  },
];

  const [open, setOpen] = useState(false);
  // Desktop-only inline nav links, shown like the live site while they fit
  // next to the logo and toolbar controls; mobile keeps them in the drawer.
  const toolbarRef = useRef(null);
  const logoRef = useRef(null);
  const controlsRef = useRef(null);
  const navRef = useRef(null);
  const neededNavWidthRef = useRef(0);
  const [showNavLinks, setShowNavLinks] = useState(true);

  useLayoutEffect(() => {
    const update = () => {
      const toolbar = toolbarRef.current;
      const nav = navRef.current;
      if (!toolbar || !nav) return;
      if (nav.offsetWidth > 0) neededNavWidthRef.current = nav.offsetWidth;
      const style = window.getComputedStyle(toolbar);
      const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const gap = (parseFloat(style.columnGap) || 0) * 2;
      const available = toolbar.clientWidth - padding - gap
        - (logoRef.current ? logoRef.current.offsetWidth : 0)
        - (controlsRef.current ? controlsRef.current.offsetWidth : 0);
      setShowNavLinks(available >= neededNavWidthRef.current + 8);
    };
    update();
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    if (observer) {
      [toolbarRef.current, logoRef.current, controlsRef.current].forEach((el) => {
        if (el) observer.observe(el);
      });
    }
    window.addEventListener("resize", update);
    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <Box sx={{ flexGrow: 1 }}>
      <AppBar className="top-nav-contrast" position="absolute" sx={{background: 'transparent', boxShadow: 'none'}}>
        <Toolbar
          ref={toolbarRef}
          sx={{
            justifyContent: "space-between",
            gap: "12px",
            width: "100%",
            maxWidth: { sm: "100%", md: "70%", lg: "53%" },
            mx: "auto",
          }}
        >
          <a className="logocolortext" ref={logoRef} href="https://maysaleba.com">
            <Stack direction="row" alignItems="center">
              <img
                src={logo}
                alt="logo"
                className="logotext"
                width="38"
                height="38"
              />
              <Typography
                variant="h6"
                noWrap
                component="div"
                sx={{
                  flexGrow: 1,
                  marginLeft: "10px",
                  marginRight: "10px",
                  fontFamily: "woojooaidpmedium",
                  fontSize: 24,
                }}
              >
              maysaleba?
              </Typography>
            </Stack>
          </a>
          <Stack
            direction="row"
            ref={navRef}
            component="div"
            sx={{
              marginLeft: "auto",
              display: showNavLinks ? "flex" : "none",
              flexShrink: 0,
              alignItems: "center",
              fontFamily: "Cairo",
              fontSize: 16,
            }}
          >
            <Link className="logocolortext" to="/switch?platforms=Switch%2CSwitch+2">
              <Box sx={{ marginRight: 2, fontFamily: "Cairo", fontSize: 16 }}>
                Switch
              </Box>
            </Link>
            <Link className="logocolortext" to="/playstation">
              <Box sx={{ marginRight: 2, fontFamily: "Cairo", fontSize: 16 }}>
                Playstation
              </Box>
            </Link>
            <Link className="logocolortext" to="/steam">
              <Box sx={{ marginRight: 2, fontFamily: "Cairo", fontSize: 16 }}>
                Steam
              </Box>
            </Link>
            <Link className="logocolortext" to="/giftcards">
              <Typography
                noWrap
                sx={{ marginRight: 2, fontFamily: "Cairo", fontSize: 16 }}
              >
                Gift Cards
              </Typography>
            </Link>
            <Link className="logocolortext" to="/faq">
              <Box sx={{ marginRight: 2, fontFamily: "Cairo", fontSize: 16 }}>
                FAQ
              </Box>
            </Link>
            <Link className="logocolortext" to="/watchlist">
              <Box sx={{ fontFamily: "Cairo", fontSize: 16 }}>
                Watchlist
              </Box>
            </Link>
          </Stack>
          <Stack
            direction="row"
            ref={controlsRef}
            alignItems="center"
            gap="12px"
          >
            <Box sx={{ display: { xs: "none", sm: "flex" }, alignItems: "center" }}>
              <button
                type="button"
                className="theme-toggle-btn"
                onClick={() => setDarkMode((prev) => !prev)}
              >
                {darkMode ? <DarkModeIcon fontSize="small" /> : <LightModeIcon fontSize="small" />}
              </button>
            </Box>
            <IconButton
              edge="start"
              color="inherit"
              aria-label="open drawer"
              sx={{
                // 40px box for a 24px icon leaves 8px of inset per side; offset
                // those so the visible gaps match the toolbar's 12px rhythm and
                // the icon's right edge lines up with the content edge.
                p: 0,
                width: 40,
                height: 40,
                ml: "-8px",
                mr: "-8px",
              }}
              onClick={() => setOpen(true)}
            >
              <MenuIcon />
            </IconButton>
          </Stack>
          <Drawer
            anchor="right"
            open={open}
            onClose={() => setOpen(false)}
            onOpen={() => {}}
          >
            <div className={classes.list}>
              <Box
                display="flex"
                justifyContent="space-between"
                alignItems="space-between"
                p={2}
                style={{ backgroundColor: "#55597d" }}
              >
                <a className="logocolortext" href="https://maysaleba.com">
                  <img
                    style={{ marginRight: "10px" }}
                    src={logo}
                    alt="logo"
                    className="logotext"
                    width="38"
                    height="38"
                  />
                </a>
                <IconButton onClick={() => setOpen(false)}>
                  <CloseIcon style={{ color: "white" }} />
                </IconButton>
              </Box>
              <Divider />
<List>
  {itemsList.map((item) => {
    const { text, icon, onClick, isThemeToggle } = item;

    return (
      <ListItem button key={text} onClick={onClick}>
        {icon && <ListItemIcon>{icon}</ListItemIcon>}

        <ListItemText
          disableTypography
          style={{ fontFamily: "Cairo", fontSize: "16px" }}
          primary={text}
        />

        {isThemeToggle && (
          <span className={`drawer-theme-toggle ${darkMode ? "active" : ""}`}>
            <span className="drawer-theme-toggle-dot" />
          </span>
        )}
      </ListItem>
    );
  })}
</List>
            </div>
          </Drawer>
        </Toolbar>
      </AppBar>
    </Box>
  );
};

export default withRouter(NaviBar);

// <List>
//  <Link to={`/`} className="linkto" style={{color: 'black', textDecoration: 'none'}}>
//   <ListItem button>
//   <GamesIcon/>
//     <ListItemText primary={'Games'} />
//   </ListItem>
//    </Link>
//    <Link to={`/giftcards`} className="linkto" style={{color: 'black', textDecoration: 'none'}}>
//   <ListItem button onClick={() => {}}>

//     <ListItemText primary={'Gift Cards'} />

//   </ListItem>
//   </Link>
//      <ListItem button onClick={() => {}}>
//     <ListItemText primary={'Contact Us'} />
//   </ListItem>
// </List>
